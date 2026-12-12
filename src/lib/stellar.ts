import { Account, BASE_FEE, Contract, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative } from "@stellar/stellar-sdk";

const server = new rpc.Server("https://soroban-testnet.stellar.org");
const contract = new Contract("CCEW4AJFY77XGHB474CGZOS26KBDKWBUHCV2XBN7HOOLRRFPN6LQP5UN");
// Public address, used only to simulate reads
const SOURCE = "GBY7XYV7QFL54GKX3YVVYXAEOIR4ZLWK2UYUEH5J5HNKSB537AUYDY3C";

export async function getGoal(id: number) {
  const tx = new TransactionBuilder(new Account(SOURCE, "0"), {
    fee: BASE_FEE,
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call("get_goal", nativeToScVal(id, { type: "u64" })))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error);
  if (!sim.result) throw new Error("No result from simulation");

  return scValToNative(sim.result.retval);
}
