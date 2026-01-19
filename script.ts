import {
    localNetAuthDefault,
} from '@canton-network/wallet-sdk'
import SpliceWalletJSONRPCDAppAPI, * as dappAPI from '@canton-network/core-wallet-dapp-rpc-client'
import SpliceWalletJSONRPCUserAPI, * as userAPI from '@canton-network/core-wallet-user-rpc-client'
import { HttpTransport } from '@canton-network/core-rpc-transport'
import {Provider, dappController } from '@canton-network/dapp-sdk'
import {AuthTokenProviderSelfSigned} from '@canton-network/core-wallet-auth'
import { v4 } from 'uuid'
import { Party } from '@canton-network/core-wallet-dapp-rpc-client'
import { ExecuteParams } from '@canton-network/core-wallet-user-rpc-client'


const dappUrl = new URL('http://localhost:3030/api/v0/dapp')
const userUrl = new URL('http://localhost:3030/api/v0/user')

let dappClient: SpliceWalletJSONRPCDAppAPI
let userClient: SpliceWalletJSONRPCUserAPI

let primaryParty: string

async function setup() {

    // since you are using keyCloak you need to use "ClientCredentialsService" from core-wallet-auth instead
    // input parameters are different
    const authProvider = new AuthTokenProviderSelfSigned(
        {
            method: "self_signed",
            issuer: "unsafe-auth",
            audience: "https://canton.network.global",
            scope: "openid daml_ledger_api offline_access",
            clientId: "ledger-api-user",
            clientSecret: "unsafe"
        },
        {
            method: "self_signed",
            issuer: "unsafe-auth",
            scope: "openid daml_ledger_api offline_access",
            audience: "https://canton.network.global",
            clientId: "ledger-api-user",
            clientSecret: "unsafe"
        },
        console
    )
    const userToken = await authProvider.getUserAccessToken()
    
    dappClient = createDappClient(userToken)
    userClient = createUserClient(userToken)

    const session = await userClient.request('addSession', {
        networkId: 'canton:localnet',
    })
    //console.log('\n\nCreated session:')
    //console.log(session)

    const response = await dappClient.request("connect")
    //console.log('\n\nConnect response:')
    //console.log(response)

    await userClient.request('syncWallets')

    const wallets = await dappClient.request('requestAccounts')
    //console.log('\n\nWallets:')
    //console.log(wallets)

    primaryParty = wallets.find((w) => w.primary).partyId

}

async function sign() {

    dappClient.request("prepareExecute",createPingCommand("3.4.0", primaryParty))
    
    await new Promise(resolve => setTimeout(resolve, 5000))



    const transactions = (await userClient.request("listTransactions"))
                            .transactions.filter(t => t.status === "pending")
    console.log('\n\nTransactions:')
    console.log(transactions)

    const signAndExecuteResult = transactions.map(async tx => {
        const { signature, signedBy } = await userClient.request("sign", {partyId: primaryParty, ...tx})

        const executeRequest: ExecuteParams = {
                signature,
                signedBy,
                commandId: tx.commandId,
                partyId: primaryParty,
            }
        return await userClient.request('execute', executeRequest)

    });

    await Promise.all(signAndExecuteResult)

    signAndExecuteResult.forEach(async (signing) => {
        const result = await signing
        console.log('\n\nresult:')
        console.log(result)
    })

}




setup()
    .then(() => sign())
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })


function createDappClient(sessionToken?: string): SpliceWalletJSONRPCDAppAPI {
    const transport = new HttpTransport(dappUrl, sessionToken)
    return new SpliceWalletJSONRPCDAppAPI(transport)
}

function createUserClient(sessionToken?: string): SpliceWalletJSONRPCUserAPI {
    const transport = new HttpTransport(userUrl,sessionToken)
    return new SpliceWalletJSONRPCUserAPI(transport)
}

const createPingCommand = (
    ledgerApiVersion: string | undefined,
    party: string
) => {
    const packageName = ledgerApiVersion?.startsWith('3.3.')
        ? 'AdminWorkflows'
        : 'canton-builtin-admin-workflow-ping'
    return {
        commands: [
            {
                CreateCommand: {
                    templateId: `#${packageName}:Canton.Internal.Ping:Ping`,
                    createArguments: {
                        id: `my-test-${new Date().getTime()}`,
                        initiator: party,
                        responder: party,
                    },
                },
            },
        ],
    }
}
