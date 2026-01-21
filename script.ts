import {
    WalletSDKImpl,
    localNetAuthDefault,
    localNetLedgerDefault,
    localNetTokenStandardDefault,
    createKeyPair,
    signTransactionHash,
    localNetStaticConfig,
} from '@canton-network/wallet-sdk'
import BlockdaemonSigningProvider from '@canton-network/core-signing-blockdaemon'
import { v4 } from 'uuid'
import { pino } from 'pino'
import { create } from 'domain'

const logger = pino({ name: '02-auth-localnet', level: 'info' })


//TODO: Use your own configuration
//TODO: documentation is here: https://docs.digitalasset.com/integrate/devnet/wallet-sdk-configuration/index.html
const sdk = new WalletSDKImpl().configure({
    logger: logger,
    authFactory: localNetAuthDefault,
    ledgerFactory: localNetLedgerDefault,
    tokenStandardFactory: localNetTokenStandardDefault,
})

logger.info('SDK initialized')

await sdk.connect()
logger.info('Connected to ledger')

//TODO: use your own scan proxy url
await sdk.connectTopology(localNetStaticConfig.LOCALNET_SCAN_PROXY_API_URL)
logger.info('Connected to topology')


//TODO: Use you own configuration for Blockdaemon
const blockdaemon = new BlockdaemonSigningProvider({
            baseUrl: process.env.BLOCKDAEMON_API_URL || '',
            apiKey: process.env.BLOCKDAEMON_API_KEY || '',
        })
const userId = 'ledger-api-user'

const controller = blockdaemon.controller(userId)

//TODO: use an appropriate name for the key
const createKey = await controller.createKey({
    name: `test`,
})

logger.info(createKey)


logger.info('generated keypair')

//TODO: replaice 'phol-test' with your desired partyHint
const generatedParty = await sdk.userLedger?.generateExternalParty(
    createKey.publicKey,
    'phol-test'
)

if (!generatedParty) {
    throw new Error('Error creating prepared party')
}
const internalTxId = v4()

logger.info('Signing the hash')
const signature = await controller.signTransaction({
    tx: Buffer.from(JSON.stringify(generatedParty!.topologyTransactions ?? [])).toString('base64'),
    txHash: generatedParty.multiHash,
    keyIdentifier: {
        publicKey: createKey.publicKey,
    },
    internalTxId: internalTxId
})
let signedHash
if(signature.status !== 'signed') {
    for(let i = 0; i < 10; i++) {
        if(!signedHash){
        logger.info('Waiting for signature to be ready...')
        await new Promise(resolve => setTimeout(resolve, 2000))
        const signature = await controller.getTransaction({
                                userId,
                                txId: internalTxId,
                            })
        if(signature.status === 'signed') {
            signedHash = signature.signature
            logger.info('Signature is ready')
            break
        }
    }
}
} else {
    signedHash = signature.signature
    logger.info('Signature obtained immediately')
}

const allocatedParty = await sdk.userLedger?.allocateExternalParty(
    signedHash,
    generatedParty
)

logger.info({ partyId: allocatedParty!.partyId }, 'Allocated party')