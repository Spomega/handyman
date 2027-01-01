// Cognito post confirmation trigger (users pool). Runs when a user confirms
// their sign-up code, and also after a password reset, so it acts only on
// PostConfirmation_ConfirmSignUp. It creates the user's profile item with the
// phone number or email they registered with and when they accepted the terms.
import type { PostConfirmationTriggerHandler } from 'aws-lambda';
import { ConditionalCheckFailedException, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import { TERMS_VERSION } from '@handyman/contracts';
import { dynamo, env } from '../../lib/aws.js';

export const handler: PostConfirmationTriggerHandler = async (event) => {
  if (event.triggerSource !== 'PostConfirmation_ConfirmSignUp') return event;

  const attributes = event.request.userAttributes;
  const userId = attributes['sub'];
  if (!userId) throw new Error('Confirmed user has no sub');
  const now = new Date().toISOString();
  const terms = event.request.clientMetadata?.['termsVersion'];

  try {
    await dynamo.send(
      new PutItemCommand({
        TableName: env('TABLE_NAME'),
        Item: marshall(
          {
            PK: `USER#${userId}`,
            SK: 'PROFILE',
            type: 'PROFILE',
            userId,
            phone: attributes['phone_number'],
            email: attributes['email'],
            createdAt: now,
            // The terms are accepted at registration; the account exists from confirmation.
            termsAcceptedAt: now,
            termsVersion: terms && terms.length <= 40 ? terms : TERMS_VERSION,
          },
          { removeUndefinedValues: true },
        ),
        // A retried confirmation must not overwrite the profile.
        ConditionExpression: 'attribute_not_exists(PK)',
      }),
    );
    console.info('Profile created', { userId });
  } catch (error) {
    if (!(error instanceof ConditionalCheckFailedException)) throw error;
    console.info('Profile already exists', { userId });
  }

  return event;
};
