// AWS SDK clients shared by a function's invocations. Created once per
// execution environment, outside the handler, so connections are reused.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';

export const dynamo = new DynamoDBClient({});
export const ssm = new SSMClient({});

/** Reads an environment variable Terraform sets, or fails loudly. */
export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

const secrets = new Map<string, Promise<string>>();

/**
 * Reads a SecureString from Parameter Store once per execution environment.
 * Secrets never go in environment variables, where the console shows them.
 */
export function secret(name: string): Promise<string> {
  let value = secrets.get(name);
  if (!value) {
    value = ssm.send(new GetParameterCommand({ Name: name, WithDecryption: true })).then((out) => {
      if (!out.Parameter?.Value) throw new Error(`Parameter ${name} has no value`);
      return out.Parameter.Value;
    });
    value.catch(() => secrets.delete(name));
    secrets.set(name, value);
  }
  return value;
}

/** For tests only. */
export function clearSecretCache(): void {
  secrets.clear();
}
