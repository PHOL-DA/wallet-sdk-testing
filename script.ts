import {
    WalletSDKImpl,
    localNetAuthDefault,
    localNetLedgerDefault,
    localNetTopologyDefault,
    localNetTokenStandardDefault,
    createKeyPair,
    localNetStaticConfig,
} from '@canton-network/wallet-sdk'
import { pino } from 'pino'
import { v4 } from 'uuid'

const logger = pino({ name: 'key-pair test', level: 'info' })

// it is important to configure the SDK correctly else you might run into connectivity or authentication issues
const sdk = new WalletSDKImpl().configure({
    logger,
    authFactory: localNetAuthDefault,
    ledgerFactory: localNetLedgerDefault,
    topologyFactory: localNetTopologyDefault,
    tokenStandardFactory: localNetTokenStandardDefault,
})

await sdk.connect()

await sdk.connectAdmin()
await sdk.connectTopology(localNetStaticConfig.LOCALNET_SCAN_PROXY_API_URL)

async function allocateParty(keypair: ReturnType<typeof createKeyPair>, name: string) {
    logger.info(`Allocating ${name} with public key ${keypair.publicKey}`)
    const sender = await sdk.userLedger?.signAndAllocateExternalParty(
        keypair.privateKey,
        name
    )
    logger.info(`Allocated ${name}`)
    return sender
}

// Generate 50 keypairs
const keypairs = Array.from({ length: 50 }, () => createKeyPair())

// Check that no two keypairs are the same
const privateKeys = new Set(keypairs.map(kp => kp.privateKey))
if (privateKeys.size !== keypairs.length) {
    throw new Error('Duplicate keypairs detected!')
}
logger.info('All keypairs are unique')

const promises = keypairs.map((keypair, i) => allocateParty(keypair, `alice`))
await Promise.all(promises)
logger.info('All 50 alices allocated')

