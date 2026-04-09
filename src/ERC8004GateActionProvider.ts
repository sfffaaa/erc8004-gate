import { ActionProvider, Network, EvmWalletProvider } from "@coinbase/agentkit";
import { SDK as Agent0SDK } from "agent0-sdk";
import { z } from "zod";
import { calculateScore } from "./scoreCalculator.js";

const GateCheckSchema = z.object({
  callerAddress: z.string().describe("The EVM address of the caller to check"),
  jobDescription: z
    .string()
    .optional()
    .describe("Optional job description for the 402 response"),
});

interface GateConfig {
  minScore: number;
  paymentAmount: string;
  paymentToken: string;
}

export class ERC8004GateActionProvider extends ActionProvider<EvmWalletProvider> {
  private readonly minScore: number;
  private readonly paymentAmount: string;
  private readonly paymentToken: string;

  constructor(config: GateConfig) {
    super("erc8004-gate", []);
    this.minScore = config.minScore;
    this.paymentAmount = config.paymentAmount;
    this.paymentToken = config.paymentToken;
  }

  getActions(walletProvider: EvmWalletProvider) {
    return [
      {
        name: "gate_check",
        description:
          "Check a caller's ERC-8004 reputation score. Returns APPROVED if score meets threshold, or a 402 payment-required JSON if not.",
        schema: GateCheckSchema,
        invoke: (args: z.infer<typeof GateCheckSchema>) =>
          this.gateCheck(walletProvider, args),
      },
    ];
  }

  private async gateCheck(
    walletProvider: EvmWalletProvider,
    args: z.infer<typeof GateCheckSchema>
  ): Promise<string> {
    const network = await walletProvider.getNetwork();
    const chainId = Number(network.chainId);
    const rpcUrl = (network as any).rpcUrl ?? "http://localhost:8545";

    const sdk = new Agent0SDK({
      chainId,
      rpcUrl,
      walletProvider: (walletProvider as any).getProvider?.() ?? walletProvider,
    });

    const agentId = `${chainId}:${args.callerAddress}`;
    const feedbacks = await sdk.searchFeedback({ agentId });
    const score = calculateScore(feedbacks);

    if (score >= this.minScore) {
      return `APPROVED: caller ${args.callerAddress} score=${score} (threshold=${this.minScore})`;
    }

    const description = args.jobDescription
      ? `Post bond to access this service: ${args.jobDescription}`
      : "Post bond to access this service";

    return JSON.stringify({
      status: 402,
      reason: "ERC-8004 score too low",
      callerScore: score,
      threshold: this.minScore,
      paymentRequired: {
        amount: this.paymentAmount,
        token: this.paymentToken,
        description,
      },
    });
  }

  supportsNetwork(network: Network): boolean {
    return network.protocolFamily === "evm";
  }
}
