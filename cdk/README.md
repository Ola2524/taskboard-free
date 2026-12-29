# taskboard-cdk

AWS CDK v2 (TypeScript) scaffold for the taskboard application. This directory currently contains only project configuration — the CDK app entry point (`bin/taskboard.ts`) and stack definitions (`lib/`) are added later.

## Prerequisites

- Node.js 20 or later
- AWS CLI configured with credentials (`aws configure` or environment variables)
- An AWS account/region to deploy into

## Commands

```bash
npm install        # install dependencies
npm run build      # compile TypeScript (tsc)
npx cdk synth      # synthesize CloudFormation templates to cdk.out/
npx cdk deploy     # deploy the stacks to AWS
npx cdk diff       # preview changes before deploying
```

## Layout

- `bin/taskboard.ts` — CDK app entry point (added later)
- `lib/` — stack definitions (added later)
- `cdk.out/` — synthesized CloudFormation output (gitignored)

## Note

`bin/taskboard.ts` and the stack code do not exist yet; `npx cdk synth` will fail until they are added.
