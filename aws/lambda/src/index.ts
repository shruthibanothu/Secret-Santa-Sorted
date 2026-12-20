import crypto from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import {
  createSessionToken,
  extractBearerToken,
  generateParticipantAccessToken,
  hashAccessToken,
  timingSafeEqualHex,
  verifyBootstrapSecret,
  verifySessionToken,
  type SessionClaims,
} from './auth.js';
import {
  clearDrawInDb,
  createExchangeWithHost,
  deleteExclusion,
  deleteMember,
  getAssignmentForGiver,
  getExchangeMeta,
  getInitials,
  getMember,
  getPurchasedIdeaIds,
  listExclusions,
  listMembers,
  putExclusion,
  putMember,
  saveDrawAssignments,
  saveExchangeMeta,
  setPurchasedIdeaIds,
  toPublicParticipant,
  updateMemberWishlist,
  type MemberRecord,
} from './db.js';
import { computeSecretDraw } from './draw.js';
import {
  normalizeExchangeCode,
  parseJsonBody,
  sanitizeString,
  validateEventDetails,
  validateId,
  validateParticipantInput,
  validatePurchasedIds,
  validateWishlist,
} from './validation.js';

function getCorsHeaders(requestOrigin: string | undefined): Record<string, string> {
  const allowedList = (process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    requestOrigin && allowedList.includes(requestOrigin) ? requestOrigin : allowedList[0] ?? '';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  };

  if (allowOrigin) {
    headers['Access-Control-Allow-Origin'] = allowOrigin;
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, X-Bootstrap-Secret';
    headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
    headers.Vary = 'Origin';
  }

  return headers;
}

function json(
  statusCode: number,
  body: unknown,
  corsHeaders: Record<string, string>
): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: corsHeaders,
    body: JSON.stringify(body),
  };
}

async function authenticate(
  event: APIGatewayProxyEventV2,
  exchangeCode: string
): Promise<{ ok: true; claims: SessionClaims } | { ok: false; status: number; error: string }> {
  const bearer = extractBearerToken(event.headers);
  if (!bearer) {
    return { ok: false, status: 401, error: 'Missing Authorization Bearer token.' };
  }
  const claims = verifySessionToken(bearer);
  if (!claims) {
    return { ok: false, status: 401, error: 'Invalid or expired session token.' };
  }
  if (claims.exchangeCode !== exchangeCode) {
    return { ok: false, status: 403, error: 'Token does not grant access to this exchange.' };
  }

  // Re-verify participant still exists and token has not been revoked
  const member = await getMember(exchangeCode, claims.userId);
  if (!member) {
    return { ok: false, status: 401, error: 'Participant access has been revoked.' };
  }
  if (member.accessTokenHash.slice(0, 16) !== claims.tokenVersion) {
    return { ok: false, status: 401, error: 'Access token has been rotated. Please sign in again.' };
  }

  return {
    ok: true,
    claims: { ...claims, isHost: member.isHost },
  };
}

export async function handler(
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyResultV2> {
  const origin = event.headers?.origin ?? event.headers?.Origin;
  const cors = getCorsHeaders(origin);
  const method = (event.requestContext?.http?.method ?? 'GET').toUpperCase();
  const rawPath = event.rawPath ?? '/';

  if (method === 'OPTIONS') {
    return { statusCode: 204, headers: cors, body: '' };
  }

  try {
    // Health check
    if (method === 'GET' && rawPath === '/health') {
      return json(200, { status: 'ok' }, cors);
    }

    // Bootstrap: Create a new exchange (protected by BOOTSTRAP_SECRET header)
    if (method === 'POST' && rawPath === '/exchanges') {
      if (!verifyBootstrapSecret(event.headers)) {
        return json(403, { error: 'Forbidden: valid bootstrap secret required.' }, cors);
      }
      const body = parseJsonBody(event.body);
      if (!body) return json(400, { error: 'Invalid JSON request body.' }, cors);

      const code = normalizeExchangeCode(typeof body.code === 'string' ? body.code : undefined);
      if (!code) return json(400, { error: 'Invalid exchange code format.' }, cors);

      const eventRes = validateEventDetails(body, code);
      if (!eventRes.ok) return json(400, { error: eventRes.error }, cors);

      const hostInput = validateParticipantInput({
        name: body.hostName,
        email: body.hostEmail,
      });
      if (!hostInput.ok) return json(400, { error: hostInput.error }, cors);

      const hostId = `host-${crypto.randomBytes(6).toString('hex')}`;
      const rawHostToken = generateParticipantAccessToken();
      const hostTokenHash = hashAccessToken(rawHostToken);

      const hostRecord: MemberRecord = {
        PK: `EXCHANGE#${code}`,
        SK: `MEMBER#${hostId}`,
        entityType: 'MEMBER',
        id: hostId,
        name: hostInput.name,
        email: hostInput.email,
        initials: getInitials(hostInput.name),
        isHost: true,
        rsvpStatus: 'confirmed',
        wishlist: { preferences: '', items: [], avoid: [], updatedAt: '' },
        accessTokenHash: hostTokenHash,
      };

      await createExchangeWithHost(eventRes.data, hostRecord);
      const sessionToken = createSessionToken(code, hostId, true, hostTokenHash);

      return json(
        201,
        {
          event: eventRes.data,
          host: toPublicParticipant(hostRecord),
          // Returned once on creation; never stored in plaintext
          hostAccessToken: rawHostToken,
          sessionToken,
        },
        cors
      );
    }

    // Parse /exchanges/{code}/... routes
    const parts = rawPath.split('/').filter(Boolean);
    if (parts[0] !== 'exchanges' || !parts[1]) {
      return json(404, { error: 'Route not found.' }, cors);
    }

    const code = normalizeExchangeCode(decodeURIComponent(parts[1]));
    if (!code) {
      return json(400, { error: 'Invalid exchange code.' }, cors);
    }

    // POST /exchanges/{code}/auth/token — exchange participant invite token for short-lived session JWT
    if (method === 'POST' && parts[2] === 'auth' && parts[3] === 'token' && parts.length === 4) {
      const body = parseJsonBody(event.body);
      const rawToken =
        body && typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
      if (!rawToken || rawToken.length < 20) {
        return json(400, { error: 'Valid accessToken is required.' }, cors);
      }

      const providedHash = hashAccessToken(rawToken);
      const members = await listMembers(code);
      const matched = members.find((m) =>
        timingSafeEqualHex(m.accessTokenHash, providedHash)
      );
      if (!matched) {
        return json(401, { error: 'Invalid invite token for this exchange.' }, cors);
      }

      const sessionToken = createSessionToken(
        code,
        matched.id,
        matched.isHost,
        matched.accessTokenHash
      );
      return json(
        200,
        {
          sessionToken,
          userId: matched.id,
          isHost: matched.isHost,
        },
        cors
      );
    }

    // All remaining routes require a valid participant-specific bearer session token
    const auth = await authenticate(event, code);
    if (!auth.ok) {
      return json(auth.status, { error: auth.error }, cors);
    }
    const { claims } = auth;

    // GET /exchanges/{code} — non-secret event state (never includes secret assignments)
    if (method === 'GET' && parts.length === 2) {
      const [meta, members, exclusions] = await Promise.all([
        getExchangeMeta(code),
        listMembers(code),
        listExclusions(code),
      ]);
      if (!meta) return json(404, { error: 'Exchange not found.' }, cors);

      return json(
        200,
        {
          event: meta.event,
          participants: members.map(toPublicParticipant),
          exclusions: exclusions.map((e) => ({
            id: e.id,
            personAId: e.personAId,
            personBId: e.personBId,
            reason: e.reason,
          })),
          drawCompletedAt: meta.drawCompletedAt,
          currentUserId: claims.userId,
        },
        cors
      );
    }

    // PUT /exchanges/{code} — update event details (host only)
    if (method === 'PUT' && parts.length === 2) {
      if (!claims.isHost) {
        return json(403, { error: 'Only the host can update event details.' }, cors);
      }
      const body = parseJsonBody(event.body);
      if (!body) return json(400, { error: 'Invalid JSON request body.' }, cors);

      const validated = validateEventDetails(body, code);
      if (!validated.ok) return json(400, { error: validated.error }, cors);

      await saveExchangeMeta(code, validated.data);
      return json(200, validated.data, cors);
    }

    // POST /exchanges/{code}/participants — add member & issue private one-time token (host only)
    if (method === 'POST' && parts[2] === 'participants' && parts.length === 3) {
      if (!claims.isHost) {
        return json(403, { error: 'Only the host can add participants.' }, cors);
      }
      const body = parseJsonBody(event.body);
      if (!body) return json(400, { error: 'Invalid JSON request body.' }, cors);

      const validated = validateParticipantInput(body);
      if (!validated.ok) return json(400, { error: validated.error }, cors);

      const memberId = `p-${crypto.randomBytes(6).toString('hex')}`;
      const rawInviteToken = generateParticipantAccessToken();
      const member: MemberRecord = {
        PK: `EXCHANGE#${code}`,
        SK: `MEMBER#${memberId}`,
        entityType: 'MEMBER',
        id: memberId,
        name: validated.name,
        email: validated.email,
        initials: getInitials(validated.name),
        isHost: false,
        rsvpStatus: 'confirmed',
        wishlist: { preferences: '', items: [], avoid: [], updatedAt: '' },
        accessTokenHash: hashAccessToken(rawInviteToken),
      };

      await putMember(member);
      return json(
        201,
        {
          participant: toPublicParticipant(member),
          accessToken: rawInviteToken,
        },
        cors
      );
    }

    // DELETE /exchanges/{code}/participants/{userId} — remove member (host only)
    if (method === 'DELETE' && parts[2] === 'participants' && parts.length === 4) {
      if (!claims.isHost) {
        return json(403, { error: 'Only the host can remove participants.' }, cors);
      }
      const targetId = validateId(decodeURIComponent(parts[3]));
      if (!targetId) return json(400, { error: 'Invalid participant ID.' }, cors);

      const target = await getMember(code, targetId);
      if (!target) return json(404, { error: 'Participant not found.' }, cors);
      if (target.isHost) {
        return json(400, { error: 'The exchange host cannot be removed.' }, cors);
      }

      const [exclusions, meta] = await Promise.all([
        listExclusions(code),
        getExchangeMeta(code),
      ]);
      const affectedRules = exclusions.filter(
        (r) => r.personAId === targetId || r.personBId === targetId
      );

      await Promise.all([
        deleteMember(code, targetId),
        ...affectedRules.map((r) => deleteExclusion(code, r.id)),
      ]);

      let drawCleared = false;
      if (meta?.drawCompletedAt) {
        await clearDrawInDb(code);
        drawCleared = true;
      }

      return json(200, { removedId: targetId, drawCleared }, cors);
    }

    // PUT /exchanges/{code}/participants/{userId}/wishlist — owner only
    if (
      method === 'PUT' &&
      parts[2] === 'participants' &&
      parts[4] === 'wishlist' &&
      parts.length === 5
    ) {
      const targetId = validateId(decodeURIComponent(parts[3]));
      if (!targetId) return json(400, { error: 'Invalid participant ID.' }, cors);
      if (claims.userId !== targetId) {
        return json(403, { error: 'You can only edit your own wishlist.' }, cors);
      }

      const body = parseJsonBody(event.body);
      if (!body) return json(400, { error: 'Invalid JSON request body.' }, cors);

      const validated = validateWishlist(body);
      if (!validated.ok) return json(400, { error: validated.error }, cors);

      await updateMemberWishlist(code, targetId, validated.data);
      return json(200, validated.data, cors);
    }

    // POST /exchanges/{code}/exclusions — add exclusion pair (host only)
    if (method === 'POST' && parts[2] === 'exclusions' && parts.length === 3) {
      if (!claims.isHost) {
        return json(403, { error: 'Only the host can manage exclusion rules.' }, cors);
      }
      const body = parseJsonBody(event.body);
      if (!body) return json(400, { error: 'Invalid JSON request body.' }, cors);

      const personAId = validateId(typeof body.personAId === 'string' ? body.personAId : undefined);
      const personBId = validateId(typeof body.personBId === 'string' ? body.personBId : undefined);
      if (!personAId || !personBId || personAId === personBId) {
        return json(400, { error: 'Choose two different valid participants.' }, cors);
      }

      const [existing, members] = await Promise.all([
        listExclusions(code),
        listMembers(code),
      ]);
      const memberIds = new Set(members.map((m) => m.id));
      if (!memberIds.has(personAId) || !memberIds.has(personBId)) {
        return json(404, { error: 'Both participants must belong to this exchange.' }, cors);
      }
      const duplicate = existing.some(
        (r) =>
          (r.personAId === personAId && r.personBId === personBId) ||
          (r.personAId === personBId && r.personBId === personAId)
      );
      if (duplicate) {
        return json(409, { error: 'That exclusion pair already exists.' }, cors);
      }

      const rule = {
        PK: `EXCHANGE#${code}`,
        SK: `EXCLUSION#ex-${crypto.randomBytes(6).toString('hex')}`,
        entityType: 'EXCLUSION' as const,
        id: '',
        personAId,
        personBId,
        reason: sanitizeString(body.reason, 100) || undefined,
      };
      rule.id = rule.SK.replace('EXCLUSION#', '');

      await putExclusion(rule);
      return json(
        201,
        {
          id: rule.id,
          personAId: rule.personAId,
          personBId: rule.personBId,
          reason: rule.reason,
        },
        cors
      );
    }

    // DELETE /exchanges/{code}/exclusions/{ruleId} — remove exclusion pair (host only)
    if (method === 'DELETE' && parts[2] === 'exclusions' && parts.length === 4) {
      if (!claims.isHost) {
        return json(403, { error: 'Only the host can manage exclusion rules.' }, cors);
      }
      const ruleId = validateId(decodeURIComponent(parts[3]));
      if (!ruleId) return json(400, { error: 'Invalid exclusion rule ID.' }, cors);

      await deleteExclusion(code, ruleId);
      return json(200, { removedId: ruleId }, cors);
    }

    // POST /exchanges/{code}/draw — run Secret Santa draw server-side (host only)
    // Never returns all assignments in the HTTP response.
    if (method === 'POST' && parts[2] === 'draw' && parts.length === 3) {
      if (!claims.isHost) {
        return json(403, { error: 'Only the host can run the Secret Santa draw.' }, cors);
      }

      const [members, exclusions] = await Promise.all([
        listMembers(code),
        listExclusions(code),
      ]);

      const draw = computeSecretDraw(
        members.map((m) => m.id),
        exclusions
      );
      if (!draw.ok) {
        return json(400, { error: draw.error }, cors);
      }

      const drawCompletedAt = new Date().toISOString().slice(0, 10);
      await saveDrawAssignments(code, draw.assignments, drawCompletedAt);

      return json(200, { drawCompletedAt, participantCount: members.length }, cors);
    }

    // DELETE /exchanges/{code}/draw — clear draw (host only)
    if (method === 'DELETE' && parts[2] === 'draw' && parts.length === 3) {
      if (!claims.isHost) {
        return json(403, { error: 'Only the host can clear the draw.' }, cors);
      }
      await clearDrawInDb(code);
      return json(200, { cleared: true }, cors);
    }

    // GET /exchanges/{code}/my-assignment — returns ONLY caller's own recipient & wishlist
    if (method === 'GET' && parts[2] === 'my-assignment' && parts.length === 3) {
      const [meta, recipientId, purchasedIdeaIds] = await Promise.all([
        getExchangeMeta(code),
        getAssignmentForGiver(code, claims.userId),
        getPurchasedIdeaIds(code, claims.userId),
      ]);
      if (!meta) return json(404, { error: 'Exchange not found.' }, cors);

      const recipient = recipientId ? await getMember(code, recipientId) : null;
      return json(
        200,
        {
          recipient: recipient ? toPublicParticipant(recipient) : null,
          purchasedIdeaIds,
          drawCompletedAt: meta.drawCompletedAt,
        },
        cors
      );
    }

    // PUT /exchanges/{code}/my-assignment/purchased — save caller's private shopping checklist
    if (
      method === 'PUT' &&
      parts[2] === 'my-assignment' &&
      parts[3] === 'purchased' &&
      parts.length === 4
    ) {
      const body = parseJsonBody(event.body);
      if (!body) return json(400, { error: 'Invalid JSON request body.' }, cors);

      const validated = validatePurchasedIds(body);
      if (!validated.ok) return json(400, { error: validated.error }, cors);

      await setPurchasedIdeaIds(code, claims.userId, validated.ids);
      return json(200, validated.ids, cors);
    }

    return json(404, { error: 'Route not found.' }, cors);
  } catch (err) {
    // Log internal details to CloudWatch only; return a safe generic error message to clients
    console.error('Unhandled Lambda error:', err);
    return json(500, { error: 'An unexpected server error occurred.' }, cors);
  }
}
