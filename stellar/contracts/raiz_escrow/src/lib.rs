#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, token, Address, Env,
};

#[contract]
pub struct Contract;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    NextGoalId,
    Goal(u64),
}

#[contracttype]
#[derive(Clone)]
pub struct Goal {
    pub id: u64,
    pub creator: Address,
    pub verifier: Address,
    pub beneficiary: Address,
    pub token: Address,
    pub target_amount: i128,
    pub total_raised: i128,
    pub verified: bool,
    pub released: bool,
}

fn save_goal(env: &Env, goal: &Goal) {
    let key = DataKey::Goal(goal.id);

    env.storage().persistent().set(&key, goal);
    env.storage().persistent().extend_ttl(&key, 100, 100_000);
}

fn load_goal(env: &Env, id: u64) -> Goal {
    env.storage()
        .persistent()
        .get(&DataKey::Goal(id))
        .unwrap_or_else(|| panic!("Goal does not exist"))
}

#[contractimpl]
impl Contract {
    pub fn create_goal(
        env: Env,
        creator: Address,
        verifier: Address,
        beneficiary: Address,
        token_address: Address,
        target_amount: i128,
    ) -> u64 {
        creator.require_auth();

        if target_amount <= 0 {
            panic!("Target must be positive");
        }

        let id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextGoalId)
            .unwrap_or(1);

        let next_id = id
            .checked_add(1)
            .unwrap_or_else(|| panic!("Goal ID overflow"));

        let goal = Goal {
            id,
            creator,
            verifier,
            beneficiary,
            token: token_address,
            target_amount,
            total_raised: 0,
            verified: false,
            released: false,
        };

        save_goal(&env, &goal);

        env.storage()
            .instance()
            .set(&DataKey::NextGoalId, &next_id);

        id
    }

    pub fn deposit(
        env: Env,
        goal_id: u64,
        donor: Address,
        amount: i128,
    ) {
        donor.require_auth();

        if amount <= 0 {
            panic!("Deposit must be positive");
        }

        let mut goal = load_goal(&env, goal_id);

        if goal.verified || goal.released {
            panic!("Goal no longer accepts deposits");
        }

        let new_total = goal
            .total_raised
            .checked_add(amount)
            .unwrap_or_else(|| panic!("Amount overflow"));

        if new_total > goal.target_amount {
            panic!("Deposit exceeds goal target");
        }

        goal.total_raised = new_total;

        let escrow_address = env.current_contract_address();
        let token_client = token::Client::new(&env, &goal.token);

        token_client.transfer(
            &donor,
            &escrow_address,
            &amount,
        );

        save_goal(&env, &goal);
    }

    pub fn verify_goal(
        env: Env,
        goal_id: u64,
        verifier: Address,
    ) {
        verifier.require_auth();

        let mut goal = load_goal(&env, goal_id);

        if verifier != goal.verifier {
            panic!("Unauthorized verifier");
        }

        if goal.verified || goal.released {
            panic!("Goal already verified or released");
        }

        if goal.total_raised < goal.target_amount {
            panic!("Funding target has not been reached");
        }

        goal.verified = true;

        save_goal(&env, &goal);
    }

    pub fn release(env: Env, goal_id: u64) -> i128 {
        let mut goal = load_goal(&env, goal_id);

        if !goal.verified {
            panic!("Goal has not been verified");
        }

        if goal.released {
            panic!("Funds already released");
        }

        let amount = goal.total_raised;

        if amount <= 0 {
            panic!("No funds available");
        }

        goal.released = true;
        save_goal(&env, &goal);

        let token_client = token::Client::new(&env, &goal.token);

        token_client.transfer(
            &env.current_contract_address(),
            &goal.beneficiary,
            &amount,
        );

        amount
    }

    pub fn get_goal(env: Env, goal_id: u64) -> Goal {
        load_goal(&env, goal_id)
    }
}

mod test;