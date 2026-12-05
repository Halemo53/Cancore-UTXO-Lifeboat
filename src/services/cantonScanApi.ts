import type { RawUtxoHolding } from '../types/canton';

/**
 * Default Canton Scan API Base URL (configurable by user in the dashboard).
 */
export const DEFAULT_SCAN_API_BASE_URL =
  'https://scan.sv-1.global.canton.network.sync.global/api/scan';

export const DEFAULT_MIGRATION_ID = 4;

export interface FetchHoldingsOptions {
  baseUrl?: string;
  migrationId?: number;
  ownerPartyId: string;
  pageSize?: number;
  maxPages?: number;
  signal?: AbortSignal;
}

export interface FetchHoldingsResult {
  utxos: RawUtxoHolding[];
  recordTime: string;
  pagesFetched: number;
  rawContractCount: number;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, unknown>;
  }
  return null;
}

function readNumericField(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  const obj = asRecord(val);
  if (obj) {
    if ('number' in obj) return readNumericField(obj.number);
    if ('rate' in obj) return readNumericField(obj.rate);
    if ('numeric' in obj) return readNumericField(obj.numeric);
    if ('value' in obj) return readNumericField(obj.value);
  }
  return null;
}

/**
 * Unwraps either Daml compact_json or ledger_api_json fields into a clean holding record.
 */
function parseContractEntry(
  entry: unknown,
  fallbackOwner: string,
  index: number,
): RawUtxoHolding | null {
  const item = asRecord(entry);
  if (!item) return null;

  const createdEvent = asRecord(item.created_event) ?? asRecord(item.createdEvent);
  const contractObj = asRecord(item.contract);

  const contractId = String(
    item.contract_id ??
      item.contractId ??
      createdEvent?.contract_id ??
      createdEvent?.contractId ??
      contractObj?.contract_id ??
      contractObj?.contractId ??
      `utxo-${index + 1}`,
  );

  const templateId = String(
    item.template_id ??
      item.templateId ??
      createdEvent?.template_id ??
      createdEvent?.templateId ??
      contractObj?.template_id ??
      'Splice.Amulet:Amulet',
  );

  // Extract payload / create_arguments across compact_json & ledger_api_json variants
  const rawPayload =
    asRecord(createdEvent?.create_arguments) ??
    asRecord(createdEvent?.createArguments) ??
    asRecord(item.create_arguments) ??
    asRecord(item.createArguments) ??
    asRecord(item.payload) ??
    asRecord(contractObj?.payload) ??
    asRecord(contractObj?.create_arguments) ??
    item;

  if (!rawPayload) return null;

  const isLocked =
    templateId.toLowerCase().includes('lockedamulet') ||
    'amulet' in rawPayload ||
    'lock' in rawPayload;

  const amuletNode = isLocked
    ? asRecord(rawPayload.amulet) ?? rawPayload
    : rawPayload;

  const amountNode = asRecord(amuletNode.amount) ?? amuletNode;

  const amountCc =
    readNumericField(amountNode.initialAmount) ??
    readNumericField(amountNode.initial_amount) ??
    readNumericField(amountNode.amount) ??
    readNumericField(amuletNode.initialAmount) ??
    readNumericField(amuletNode.initial_amount);

  if (amountCc === null || amountCc <= 0) {
    return null;
  }

  const createdAtRound =
    readNumericField(amountNode.createdAt) ??
    readNumericField(amountNode.created_at) ??
    readNumericField(amuletNode.createdAt) ??
    0;

  const ratePerRound =
    readNumericField(amountNode.ratePerRound) ??
    readNumericField(amountNode.rate_per_round);

  const createdAtTimeRaw =
    createdEvent?.created_at ??
    createdEvent?.createdAt ??
    item.record_time ??
    item.created_at ??
    item.createdAt ??
    null;

  const lockNode = asRecord(rawPayload.lock);
  const lockHolders = Array.isArray(lockNode?.holders) ? lockNode.holders : [];
  const lockHolder =
    lockHolders.length > 0 && typeof lockHolders[0] === 'string'
      ? lockHolders[0]
      : null;
  const lockExpiresAt =
    typeof lockNode?.expiresAt === 'string'
      ? lockNode.expiresAt
      : typeof lockNode?.expires_at === 'string'
        ? lockNode.expires_at
        : null;

  const owner =
    typeof amuletNode.owner === 'string'
      ? amuletNode.owner
      : typeof rawPayload.owner === 'string'
        ? rawPayload.owner
        : fallbackOwner;

  return {
    contractId,
    templateId,
    owner,
    amountCc,
    createdAtRound: createdAtRound ?? 0,
    ratePerRound,
    createdAtTime: typeof createdAtTimeRaw === 'string' ? createdAtTimeRaw : null,
    isLocked,
    lockHolder,
    lockExpiresAt,
  };
}

/**
 * Parses a raw JSON object or array returned by Canton Scan `POST /v2/holdings/state`.
 */
export function parseScanHoldingsPayload(
  data: unknown,
  fallbackOwner = '',
): { utxos: RawUtxoHolding[]; nextPageToken: string | null; rawCount: number } {
  let contractsArray: unknown[] = [];
  let nextPageToken: string | null = null;

  if (Array.isArray(data)) {
    contractsArray = data;
  } else {
    const obj = asRecord(data);
    if (!obj) {
      throw new Error('Unexpected response format: expected a JSON object or array.');
    }

    const candidates = [
      obj.active_contracts,
      obj.activeContracts,
      obj.contracts,
      obj.holdings,
      obj.items,
      obj.results,
    ];
    const matched = candidates.find((c) => Array.isArray(c));
    if (!matched || !Array.isArray(matched)) {
      throw new Error(
        'Could not locate an "active_contracts" array in the Scan API JSON payload.',
      );
    }
    contractsArray = matched;

    const token = obj.next_page_token ?? obj.nextPageToken;
    if (typeof token === 'string' && token.length > 0) {
      nextPageToken = token;
    }
  }

  const utxos: RawUtxoHolding[] = [];
  contractsArray.forEach((entry, index) => {
    const parsed = parseContractEntry(entry, fallbackOwner, index);
    if (parsed) {
      utxos.push(parsed);
    }
  });

  return {
    utxos,
    nextPageToken,
    rawCount: contractsArray.length,
  };
}

/**
 * Queries Canton Scan API `POST /v2/holdings/state` with automatic pagination.
 */
export async function fetchCantonHoldings(
  options: FetchHoldingsOptions,
): Promise<FetchHoldingsResult> {
  const {
    baseUrl = DEFAULT_SCAN_API_BASE_URL,
    migrationId = DEFAULT_MIGRATION_ID,
    ownerPartyId,
    pageSize = 100,
    maxPages = 20,
    signal,
  } = options;

  const trimmedParty = ownerPartyId.trim();
  if (!trimmedParty) {
    throw new Error('Please enter a valid Canton owner Party ID.');
  }

  const cleanBaseUrl = baseUrl.trim().replace(/\/+$/, '');
  const endpoint = `${cleanBaseUrl}/v2/holdings/state`;
  const recordTime = new Date().toISOString();

  const allUtxos: RawUtxoHolding[] = [];
  let nextPageToken: string | null = null;
  let pagesFetched = 0;
  let rawContractCount = 0;

  do {
    const body: Record<string, unknown> = {
      migration_id: migrationId,
      record_time: recordTime,
      record_time_match: 'at_or_before',
      page_size: pageSize,
      owner_party_ids: [trimmedParty],
    };

    if (nextPageToken) {
      body.after = nextPageToken;
    }

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      throw new Error(
        `Network or CORS error reaching ${cleanBaseUrl}. You can configure an alternate Scan API endpoint or paste a /v2/holdings/state JSON response directly.`,
      );
    }

    if (!response.ok) {
      let detail = '';
      try {
        const text = await response.text();
        if (text && !text.trim().startsWith('<')) {
          detail = ` (${text.slice(0, 180)})`;
        }
      } catch {
        // ignore body read error
      }
      throw new Error(
        `Scan API returned HTTP ${response.status} ${response.statusText}${detail}. Check Party ID, migration_id, or endpoint access.`,
      );
    }

    const json = await response.json();
    const parsed = parseScanHoldingsPayload(json, trimmedParty);
    allUtxos.push(...parsed.utxos);
    rawContractCount += parsed.rawCount;
    nextPageToken = parsed.nextPageToken;
    pagesFetched += 1;
  } while (nextPageToken && pagesFetched < maxPages);

  return {
    utxos: allUtxos,
    recordTime,
    pagesFetched,
    rawContractCount,
  };
}

/**
 * Generates a realistic Canton Scan `/v2/holdings/state` payload strictly for
 * offline testing / schema inspection when explicitly chosen by the user.
 */
export function buildSampleScanHoldingsJson(
  partyId = 'validator-treasury::1220df4d3b75e0f5c9991d6137ce91979b79b680c3a54cd76d5afbba31383f6d2357',
) {
  const specs = [
    { amount: '1.1500000000', round: '148912', id: '00775e71405480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d01' },
    { amount: '2.4000000000', round: '149105', id: '00819a22405480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d02' },
    { amount: '3.6500000000', round: '149480', id: '00944b89105480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d03' },
    { amount: '7.8000000000', round: '150012', id: '00a31c90205480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d04' },
    { amount: '11.2500000000', round: '150440', id: '00b18d33205480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d05' },
    { amount: '14.9000000000', round: '150891', id: '00c45e78105480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d06' },
    { amount: '26.5000000000', round: '151204', id: '00d72f11905480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d07' },
    { amount: '42.0000000000', round: '151550', id: '00e19a44105480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d08' },
    { amount: '88.7500000000', round: '152102', id: '00f03b55805480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d09' },
    { amount: '245.0000000000', round: '152677', id: '00112c66705480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d10' },
    { amount: '680.0000000000', round: '153015', id: '00229d77605480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d11' },
    { amount: '2450.0000000000', round: '153490', id: '00338e88505480321bb230e7b3effd1552a6c4125274d6749486ff4d2d485d12' },
  ];

  const now = Date.now();
  return {
    record_time: new Date(now).toISOString(),
    migration_id: 4,
    active_contracts: specs.map((item, idx) => ({
      contract_id: item.id,
      template_id: 'splice-amulet:Splice.Amulet:Amulet',
      created_event: {
        contract_id: item.id,
        template_id: 'splice-amulet:Splice.Amulet:Amulet',
        created_at: new Date(now - (specs.length - idx) * 36 * 3600_000).toISOString(),
        create_arguments: {
          dso: 'DSO::1220b1431ef217342db44d516bb9befde802be7d8899637d290895fa58880f19accc',
          owner: partyId,
          amount: {
            createdAt: { number: item.round },
            initialAmount: item.amount,
            ratePerRound: { rate: '0.0002325876' },
          },
        },
      },
    })),
  };
}
