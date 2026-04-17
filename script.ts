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
import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const UTILITIES_DARS_DIR = 'utilities-dars'
const TRANSFER_PREAPPROVAL_TEMPLATE =
    '#utility-registry-app-v0:Utility.Registry.App.V0.Model.TransferPreapproval:TransferPreapproval'
// include here which instruments you want the preapproval for
const INSTRUMENT_IDS = ['INST']

const logger = pino({
    name: 'upload-dars-and-transfer-preapproval',
    level: 'info',
})

// it is important to configure the SDK correctly else you might run into connectivity or authentication issues
const sdk = new WalletSDKImpl().configure({
    logger,
    authFactory: localNetAuthDefault,
    ledgerFactory: localNetLedgerDefault,
    topologyFactory: localNetTopologyDefault,
    tokenStandardFactory: localNetTokenStandardDefault,
})

logger.info('SDK initialized')

await sdk.connect()
logger.info('Connected to ledger')

await sdk.connectAdmin()
await sdk.connectTopology(localNetStaticConfig.LOCALNET_SCAN_PROXY_API_URL)

const here = path.dirname(fileURLToPath(import.meta.url))

const utilitiesDarsPath = path.join(here, UTILITIES_DARS_DIR)
const darFiles = (await fs.readdir(utilitiesDarsPath))
    .filter((fileName: string) => fileName.endsWith('.dar'))
    .sort((a: string, b: string) => a.localeCompare(b))

if (darFiles.length === 0) {
    throw new Error(`No .dar files found in ${utilitiesDarsPath}`)
}

for (const darFileName of darFiles) {
    const darPath = path.join(utilitiesDarsPath, darFileName)
    try {
        const darBytes = await fs.readFile(darPath)
        await sdk.adminLedger!.uploadDar(darBytes)
        logger.info({ darFileName }, 'DAR uploaded')
    } catch (error: any) {
        const message =
            error instanceof Error ? error.message : JSON.stringify(error)
        const alreadyUploaded =
            message.includes('ALREADY_EXISTS') ||
            message.includes('already exists') ||
            message.includes('PACKAGE_ALREADY_EXISTS')

        if (alreadyUploaded) {
            logger.info({ darFileName }, 'DAR already uploaded, skipping')
            continue
        }

        logger.error({ error, darFileName }, 'Failed to upload DAR')
        throw error
    }
}

logger.info({ count: darFiles.length }, 'Finished DAR upload step')

const keyPairReceiver = createKeyPair()
const keyPairOperator = createKeyPair()
const keyPairInstrumentAdmin = createKeyPair()

const receiver = await sdk.userLedger!.signAndAllocateExternalParty(
    keyPairReceiver.privateKey,
    'receiver'
)

// operator and instrument admin should be fetched and not created
const operator = await sdk.userLedger!.signAndAllocateExternalParty(
    keyPairOperator.privateKey,
    'operator'
)

// operator and instrument admin should be fetched and not created
const instrumentAdmin = await sdk.userLedger!.signAndAllocateExternalParty(
    keyPairInstrumentAdmin.privateKey,
    'instrument-admin'
)

logger.info({ partyId: receiver.partyId }, 'Created receiver party')
logger.info({ partyId: operator.partyId }, 'Created operator party')
logger.info({ partyId: instrumentAdmin.partyId }, 'Created instrument admin party')

await sdk.setPartyId(receiver.partyId)

// This uses a custom CreateCommand payload.
const createTransferPreapprovalCmd = {
    CreateCommand: {
        templateId: TRANSFER_PREAPPROVAL_TEMPLATE,
        createArguments: {
            operator: operator.partyId,
            receiver: receiver.partyId,
            instrumentAdmin: instrumentAdmin.partyId,
            instrumentAllowances: INSTRUMENT_IDS.map((id) => ({ id })),
        },
    },
}

await sdk.userLedger!.prepareSignExecuteAndWaitFor(
    createTransferPreapprovalCmd,
    keyPairReceiver.privateKey,
    v4()
)

logger.info('Created TransferPreapproval contract')
