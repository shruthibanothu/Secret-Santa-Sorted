import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand,
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import type { EventDetails, WishlistData } from './validation.js';

const TABLE_NAME = process.env.TABLE_NAME ?? '';

if (!TABLE_NAME) {
  // Checked again on invocation so unit imports remain safe
  console.warn('TABLE_NAME environment variable is not set.');
}

const rawClient = new DynamoDBClient({});
export const ddb = DynamoDBDocumentClient.from(rawClient, {
  marshallOptions: { removeUndefinedValues: true },
});

export interface MemberRecord {
  PK: string;
  SK: string;
  entityType: 'MEMBER';
  id: string;
  name: string;
  email: string;
  initials: string;
  isHost: boolean;
  rsvpStatus: 'confirmed' | 'pending';
  wishlist: WishlistData;
  /** SHA-256 hash of participant's private access token (never returned to clients) */
  accessTokenHash: string;
}

export interface PublicParticipant {
  id: string;
  name: string;
  email: string;
  initials: string;
  isHost: boolean;
  rsvpStatus: 'confirmed' | 'pending';
  wishlist: WishlistData;
}

export interface ExclusionRecord {
  PK: string;
  SK: string;
  entityType: 'EXCLUSION';
  id: string;
  personAId: string;
  personBId: string;
  reason?: string;
}

export interface MetaRecord {
  PK: string;
  SK: string;
  entityType: 'META';
  event: EventDetails;
  drawCompletedAt: string | null;
}

export function pk(code: string): string {
  return `EXCHANGE#${code}`;
}

export function toPublicParticipant(member: MemberRecord): PublicParticipant {
  return {
    id: member.id,
    name: member.name,
    email: member.email,
    initials: member.initials,
    isHost: member.isHost,
    rsvpStatus: member.rsvpStatus,
    wishlist: member.wishlist,
  };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export async function getExchangeMeta(code: string): Promise<MetaRecord | null> {
  const res = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: 'META' },
    })
  );
  return (res.Item as MetaRecord | undefined) ?? null;
}

export async function listMembers(code: string): Promise<MemberRecord[]> {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
      ExpressionAttributeValues: {
        ':pk': pk(code),
        ':prefix': 'MEMBER#',
      },
    })
  );
  return (res.Items as MemberRecord[] | undefined) ?? [];
}

export async function getMember(code: string, userId: string): Promise<MemberRecord | null> {
  const res = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: `MEMBER#${userId}` },
    })
  );
  return (res.Item as MemberRecord | undefined) ?? null;
}

export async function listExclusions(code: string): Promise<ExclusionRecord[]> {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
      ExpressionAttributeValues: {
        ':pk': pk(code),
        ':prefix': 'EXCLUSION#',
      },
    })
  );
  return (res.Items as ExclusionRecord[] | undefined) ?? [];
}

export async function saveExchangeMeta(code: string, event: EventDetails): Promise<void> {
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: 'META' },
      UpdateExpression: 'SET event = :event, entityType = :type',
      ExpressionAttributeValues: {
        ':event': event,
        ':type': 'META',
      },
    })
  );
}

export async function createExchangeWithHost(
  event: EventDetails,
  host: MemberRecord
): Promise<void> {
  await ddb.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: TABLE_NAME,
            Item: {
              PK: pk(event.code),
              SK: 'META',
              entityType: 'META',
              event,
              drawCompletedAt: null,
            } satisfies MetaRecord,
            ConditionExpression: 'attribute_not_exists(PK)',
          },
        },
        {
          Put: {
            TableName: TABLE_NAME,
            Item: host,
            ConditionExpression: 'attribute_not_exists(PK)',
          },
        },
      ],
    })
  );
}

export async function putMember(member: MemberRecord): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: member,
    })
  );
}

export async function deleteMember(code: string, userId: string): Promise<void> {
  await ddb.send(
    new DeleteCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: `MEMBER#${userId}` },
    })
  );
}

export async function updateMemberWishlist(
  code: string,
  userId: string,
  wishlist: WishlistData
): Promise<void> {
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: `MEMBER#${userId}` },
      UpdateExpression: 'SET wishlist = :wishlist',
      ConditionExpression: 'attribute_exists(PK)',
      ExpressionAttributeValues: {
        ':wishlist': wishlist,
      },
    })
  );
}

export async function putExclusion(rule: ExclusionRecord): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: rule,
    })
  );
}

export async function deleteExclusion(code: string, ruleId: string): Promise<void> {
  await ddb.send(
    new DeleteCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: `EXCLUSION#${ruleId}` },
    })
  );
}

export async function getAssignmentForGiver(
  code: string,
  giverId: string
): Promise<string | null> {
  const res = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: `ASSIGNMENT#${giverId}` },
    })
  );
  return (res.Item?.recipientId as string | undefined) ?? null;
}

export async function getPurchasedIdeaIds(code: string, giverId: string): Promise<string[]> {
  const res = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: `PURCHASED#${giverId}` },
    })
  );
  return Array.isArray(res.Item?.ideaIds) ? (res.Item.ideaIds as string[]) : [];
}

export async function setPurchasedIdeaIds(
  code: string,
  giverId: string,
  ideaIds: string[]
): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        PK: pk(code),
        SK: `PURCHASED#${giverId}`,
        entityType: 'PURCHASED',
        ideaIds,
        updatedAt: new Date().toISOString(),
      },
    })
  );
}

async function deleteByPrefix(code: string, prefix: string): Promise<void> {
  const res = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
      ProjectionExpression: 'PK, SK',
      ExpressionAttributeValues: {
        ':pk': pk(code),
        ':prefix': prefix,
      },
    })
  );
  const items = res.Items ?? [];
  for (let i = 0; i < items.length; i += 25) {
    const chunk = items.slice(i, i + 25);
    await ddb.send(
      new BatchWriteCommand({
        RequestItems: {
          [TABLE_NAME]: chunk.map((item) => ({
            DeleteRequest: { Key: { PK: item.PK, SK: item.SK } },
          })),
        },
      })
    );
  }
}

export async function clearDrawInDb(code: string): Promise<void> {
  await Promise.all([
    deleteByPrefix(code, 'ASSIGNMENT#'),
    deleteByPrefix(code, 'PURCHASED#'),
  ]);
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: 'META' },
      UpdateExpression: 'SET drawCompletedAt = :null',
      ExpressionAttributeValues: { ':null': null },
    })
  );
}

export async function saveDrawAssignments(
  code: string,
  assignments: Record<string, string>,
  drawCompletedAt: string
): Promise<void> {
  // Remove previous draw & purchased checkmarks first
  await clearDrawInDb(code);

  const entries = Object.entries(assignments);
  const transactItems = [
    ...entries.map(([giverId, recipientId]) => ({
      Put: {
        TableName: TABLE_NAME,
        Item: {
          PK: pk(code),
          SK: `ASSIGNMENT#${giverId}`,
          entityType: 'ASSIGNMENT',
          giverId,
          recipientId,
          createdAt: drawCompletedAt,
        },
      },
    })),
    {
      Update: {
        TableName: TABLE_NAME,
        Key: { PK: pk(code), SK: 'META' },
        UpdateExpression: 'SET drawCompletedAt = :ts',
        ExpressionAttributeValues: { ':ts': drawCompletedAt },
      },
    },
  ];

  // DynamoDB TransactWrite supports up to 100 items atomically
  if (transactItems.length <= 100) {
    await ddb.send(new TransactWriteCommand({ TransactItems: transactItems }));
    return;
  }

  for (let i = 0; i < entries.length; i += 25) {
    const chunk = entries.slice(i, i + 25);
    await ddb.send(
      new BatchWriteCommand({
        RequestItems: {
          [TABLE_NAME]: chunk.map(([giverId, recipientId]) => ({
            PutRequest: {
              Item: {
                PK: pk(code),
                SK: `ASSIGNMENT#${giverId}`,
                entityType: 'ASSIGNMENT',
                giverId,
                recipientId,
                createdAt: drawCompletedAt,
              },
            },
          })),
        },
      })
    );
  }
  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { PK: pk(code), SK: 'META' },
      UpdateExpression: 'SET drawCompletedAt = :ts',
      ExpressionAttributeValues: { ':ts': drawCompletedAt },
    })
  );
}
