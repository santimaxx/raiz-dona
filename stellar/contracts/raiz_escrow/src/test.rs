#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::Address as _,
    token,
    Address,
    Env,
};

#[test]
fn test_complete_escrow_flow() {
    let env = Env::default();
    env.mock_all_auths();

    let creator = Address::generate(&env);
    let verifier = Address::generate(&env);
    let beneficiary = Address::generate(&env);
    let donor = Address::generate(&env);

    let token_admin = Address::generate(&env);
    let token_contract =
        env.register_stellar_asset_contract_v2(token_admin.clone());
    let token_address = token_contract.address();

    let token_admin_client =
        token::StellarAssetClient::new(&env, &token_address);
    let token_client = token::Client::new(&env, &token_address);

    token_admin_client.mint(&donor, &1_000);

    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let goal_id = client.create_goal(
        &creator,
        &verifier,
        &beneficiary,
        &token_address,
        &100,
    );

    client.deposit(&goal_id, &donor, &100);

    assert_eq!(token_client.balance(&donor), 900);
    assert_eq!(token_client.balance(&contract_id), 100);

    let goal = client.get_goal(&goal_id);
    assert_eq!(goal.total_raised, 100);
    assert_eq!(goal.verified, false);
    assert_eq!(goal.released, false);

    client.verify_goal(&goal_id, &verifier);

    let goal = client.get_goal(&goal_id);
    assert_eq!(goal.verified, true);

    let released_amount = client.release(&goal_id);

    assert_eq!(released_amount, 100);
    assert_eq!(token_client.balance(&contract_id), 0);
    assert_eq!(token_client.balance(&beneficiary), 100);

    let goal = client.get_goal(&goal_id);
    assert_eq!(goal.released, true);
}

#[test]
#[should_panic]
fn test_cannot_verify_before_target_is_reached() {
    let env = Env::default();
    env.mock_all_auths();

    let creator = Address::generate(&env);
    let verifier = Address::generate(&env);
    let beneficiary = Address::generate(&env);
    let token_admin = Address::generate(&env);

    let token_contract =
        env.register_stellar_asset_contract_v2(token_admin);
    let token_address = token_contract.address();

    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let goal_id = client.create_goal(
        &creator,
        &verifier,
        &beneficiary,
        &token_address,
        &100,
    );

    client.verify_goal(&goal_id, &verifier);
}

#[test]
#[should_panic]
fn test_wrong_verifier_cannot_approve_goal() {
    let env = Env::default();
    env.mock_all_auths();

    let creator = Address::generate(&env);
    let verifier = Address::generate(&env);
    let unauthorized = Address::generate(&env);
    let beneficiary = Address::generate(&env);
    let token_admin = Address::generate(&env);

    let token_contract =
        env.register_stellar_asset_contract_v2(token_admin);
    let token_address = token_contract.address();

    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let goal_id = client.create_goal(
        &creator,
        &verifier,
        &beneficiary,
        &token_address,
        &100,
    );

    client.verify_goal(&goal_id, &unauthorized);
}
#[test]
#[should_panic(expected = "Deposit exceeds goal target")]
fn test_cannot_deposit_over_target() {
    let env = Env::default();
    env.mock_all_auths();

    let creator = Address::generate(&env);
    let verifier = Address::generate(&env);
    let beneficiary = Address::generate(&env);
    let donor = Address::generate(&env);

    let token_admin = Address::generate(&env);
    let token_contract =
        env.register_stellar_asset_contract_v2(token_admin);
    let token_address = token_contract.address();

    let token_admin_client =
        token::StellarAssetClient::new(&env, &token_address);
    token_admin_client.mint(&donor, &1_000);

    let contract_id = env.register(Contract, ());
    let client = ContractClient::new(&env, &contract_id);

    let goal_id = client.create_goal(
        &creator,
        &verifier,
        &beneficiary,
        &token_address,
        &100,
    );

    client.deposit(&goal_id, &donor, &101);
}