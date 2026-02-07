import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import {
  AgentCoreGateway,
  AgentCoreGatewayExecutionRole,
} from "../agentcore/agentcore-gateway";

interface AgentGatewayStackProps extends cdk.StackProps {}

export class AgentGatewayStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: AgentGatewayStackProps) {
    super(scope, id, props);

    const executionRole = new AgentCoreGatewayExecutionRole(
      this,
      "executionRole"
    );

    const gateway = new AgentCoreGateway(this, "main-gateway", {
      executionRole: executionRole,
      gatewayName: "main-gateway",
      description: "AgentCore Gateway",
      enableSemanticSearch: true,
      exceptionLevel: "DEBUG",
    });
  }
}
