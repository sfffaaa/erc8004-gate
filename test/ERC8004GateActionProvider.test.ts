import { describe, it, expect, vi, beforeEach } from "vitest";
import { ERC8004GateActionProvider } from "../src/ERC8004GateActionProvider.js";

// Mock agent0-sdk — it's ESM-only, cannot load in test env
vi.mock("agent0-sdk", () => ({
  SDK: vi.fn().mockImplementation(() => ({
    searchFeedback: vi.fn(),
  })),
}));

// Mock scoreCalculator to control scores in tests
vi.mock("../src/scoreCalculator.js", () => ({
  calculateScore: vi.fn(),
}));

import { calculateScore } from "../src/scoreCalculator.js";
import { SDK as Agent0SDK } from "agent0-sdk";

const mockWalletProvider = {
  getAddress: vi.fn().mockResolvedValue("0xServiceProvider"),
  getNetwork: vi.fn().mockResolvedValue({ chainId: 1, protocolFamily: "evm" }),
  getProvider: vi.fn().mockReturnValue({}),
} as any;

describe("ERC8004GateActionProvider", () => {
  let provider: ERC8004GateActionProvider;
  let mockSearchFeedback: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    provider = new ERC8004GateActionProvider({
      minScore: 50,
      paymentAmount: "1",
      paymentToken: "USDC",
    });
    mockSearchFeedback = vi.fn().mockResolvedValue([]);
    vi.mocked(Agent0SDK).mockImplementation(() => ({
      searchFeedback: mockSearchFeedback,
    }) as any);
  });

  it("returns APPROVED when caller score meets threshold", async () => {
    mockSearchFeedback.mockResolvedValue([{ value: 100 }]);
    vi.mocked(calculateScore).mockReturnValue(72);

    const actions = provider.getActions(mockWalletProvider);
    const gateCheck = actions.find((a) => a.name === "gate_check")!;
    const result = await gateCheck.invoke({
      callerAddress: "0xCallerHigh",
    });

    expect(result).toContain("APPROVED");
    expect(result).toContain("72");
  });

  it("returns 402 JSON when caller score is below threshold", async () => {
    mockSearchFeedback.mockResolvedValue([{ value: -100 }]);
    vi.mocked(calculateScore).mockReturnValue(23);

    const actions = provider.getActions(mockWalletProvider);
    const gateCheck = actions.find((a) => a.name === "gate_check")!;
    const result = await gateCheck.invoke({
      callerAddress: "0xCallerLow",
    });

    const parsed = JSON.parse(result);
    expect(parsed.status).toBe(402);
    expect(parsed.callerScore).toBe(23);
    expect(parsed.threshold).toBe(50);
    expect(parsed.paymentRequired.amount).toBe("1");
    expect(parsed.paymentRequired.token).toBe("USDC");
  });

  it("returns 402 when caller has no feedback (score=0)", async () => {
    mockSearchFeedback.mockResolvedValue([]);
    vi.mocked(calculateScore).mockReturnValue(0);

    const actions = provider.getActions(mockWalletProvider);
    const gateCheck = actions.find((a) => a.name === "gate_check")!;
    const result = await gateCheck.invoke({
      callerAddress: "0xCallerNew",
    });

    const parsed = JSON.parse(result);
    expect(parsed.status).toBe(402);
    expect(parsed.callerScore).toBe(0);
  });

  it("uses custom minScore threshold", async () => {
    const strictProvider = new ERC8004GateActionProvider({
      minScore: 80,
      paymentAmount: "5",
      paymentToken: "USDC",
    });
    mockSearchFeedback.mockResolvedValue([{ value: 50 }]);
    vi.mocked(calculateScore).mockReturnValue(72);

    const actions = strictProvider.getActions(mockWalletProvider);
    const gateCheck = actions.find((a) => a.name === "gate_check")!;
    const result = await gateCheck.invoke({
      callerAddress: "0xCaller",
    });

    const parsed = JSON.parse(result);
    expect(parsed.status).toBe(402);
    expect(parsed.threshold).toBe(80);
  });

  it("passes jobDescription into 402 response when provided", async () => {
    mockSearchFeedback.mockResolvedValue([]);
    vi.mocked(calculateScore).mockReturnValue(0);

    const actions = provider.getActions(mockWalletProvider);
    const gateCheck = actions.find((a) => a.name === "gate_check")!;
    const result = await gateCheck.invoke({
      callerAddress: "0xCaller",
      jobDescription: "Image processing task",
    });

    const parsed = JSON.parse(result);
    expect(parsed.paymentRequired.description).toContain("Image processing task");
  });

  it("supportsNetwork returns true for evm", () => {
    expect(provider.supportsNetwork({ protocolFamily: "evm", chainId: "1" } as any)).toBe(true);
  });

  it("supportsNetwork returns false for non-evm", () => {
    expect(provider.supportsNetwork({ protocolFamily: "svm" } as any)).toBe(false);
  });

  it("returns APPROVED when caller score exactly equals threshold", async () => {
    mockSearchFeedback.mockResolvedValue([{ value: 50 }]);
    vi.mocked(calculateScore).mockReturnValue(50); // exactly minScore=50

    const actions = provider.getActions(mockWalletProvider);
    const gateCheck = actions.find((a) => a.name === "gate_check")!;
    const result = await gateCheck.invoke({
      callerAddress: "0xCallerBoundary",
    });

    expect(result).toContain("APPROVED");
    expect(result).toContain("50");
  });
});
