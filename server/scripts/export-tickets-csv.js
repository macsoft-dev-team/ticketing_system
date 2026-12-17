/**
 * Script: Export Tickets to CSV
 *
 * Exports ticket records with creator, state, motor HP, and service center details
 * into a UTF-8 CSV file (with BOM for Excel compatibility).
 *
 * Usage:
 *   node server/scripts/export-tickets-csv.js [options]
 *   or from within server directory:
 *   npm run export-tickets-csv -- [options]
 *
 * Options:
 *   --out=<path>        Output CSV file path (default: ./tickets_export_<timestamp>.csv)
 *   --status=<status>   Filter by TicketStatus (e.g., OPEN, IN_PROGRESS, CLOSED)
 *   --from=<YYYY-MM-DD> Filter tickets created on or after this date
 *   --to=<YYYY-MM-DD>   Filter tickets created on or before this date
 *   --active-only       Exclude soft-deleted tickets (deletedAt != null)
 *   --help, -h          Show help instructions
 */

const fs = require('fs');
const path = require('path');
const moment = require('moment');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { prisma } = require('../lib/clients');

const CSV_HEADERS = [
  'ticket_id',
  'ticket_code',
  'created_date',
  'updated_date',
  'created_by',
  'creator_phone',
  'creator_role',
  'state_name',
  'village',
  'block',
  'customer_name',
  'farmer_name',
  'controller_number',
  'imei',
  'hp',
  'motor_hp',
  'motor_type',
  'fault_code',
  'fault_type',
  'description',
  'status',
  'priority',
  'pumpPlacementDepth',
  'cableLength',
  'service_center',
  'service_center_code',
];

function printHelp() {
  console.log(`
Usage: node server/scripts/export-tickets-csv.js [options]

Options:
  --out=<path>         Output CSV file path (default: ./tickets_export_<timestamp>.csv)
  --status=<status>    Filter by ticket status (e.g., OPEN, IN_PROGRESS, CLOSED)
  --from=<YYYY-MM-DD>  Filter tickets created on or after this date
  --to=<YYYY-MM-DD>    Filter tickets created on or before this date
  --active-only        Exclude soft-deleted tickets
  --help, -h           Show this help message
`);
}

function parseArgs(argv) {
  const options = {
    out: null,
    status: null,
    from: null,
    to: null,
    activeOnly: false,
  };

  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else if (arg.startsWith('--out=')) {
      options.out = arg.slice('--out='.length).trim();
    } else if (arg.startsWith('--status=')) {
      options.status = arg.slice('--status='.length).trim().toUpperCase();
    } else if (arg.startsWith('--from=')) {
      options.from = arg.slice('--from='.length).trim();
    } else if (arg.startsWith('--to=')) {
      options.to = arg.slice('--to='.length).trim();
    } else if (arg === '--active-only') {
      options.activeOnly = true;
    } else {
      console.error(`Unknown argument: ${arg}`);
      printHelp();
      process.exit(1);
    }
  }

  return options;
}

function escapeCsvValue(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatDate(date) {
  if (!date) return '';
  return moment(date).format('YYYY-MM-DD HH:mm:ss');
}

function buildWhereClause(options) {
  const where = {};

  if (options.activeOnly) {
    where.deletedAt = null;
  }

  if (options.status) {
    where.status = options.status;
  }

  if (options.from || options.to) {
    where.createdAt = {};
    if (options.from) {
      const fromDate = moment(options.from, 'YYYY-MM-DD', true);
      if (!fromDate.isValid()) {
        throw new Error(`Invalid --from date: "${options.from}". Expected YYYY-MM-DD.`);
      }
      where.createdAt.gte = fromDate.startOf('day').toDate();
    }
    if (options.to) {
      const toDate = moment(options.to, 'YYYY-MM-DD', true);
      if (!toDate.isValid()) {
        throw new Error(`Invalid --to date: "${options.to}". Expected YYYY-MM-DD.`);
      }
      where.createdAt.lte = toDate.endOf('day').toDate();
    }
  }

  return where;
}

function mapTicketToRow(ticket) {
  return [
    ticket.id,
    ticket.ticketCode,
    formatDate(ticket.createdAt),
    formatDate(ticket.updatedAt),
    ticket.createdByUser?.name ?? '',
    ticket.createdByUser?.phone ?? '',
    ticket.createdByUser?.role ?? '',
    ticket.state?.name ?? '',
    ticket.village ?? '',
    ticket.block ?? '',
    ticket.customerName ?? '',
    ticket.farmerName ?? '',
    ticket.controllerNo ?? '',
    ticket.imei ?? '',
    ticket.hp ?? '',
    ticket.motorhp?.label ?? '',
    ticket.motorType ?? '',
    ticket.faultCode ?? '',
    ticket.faultType ?? '',
    ticket.description ?? '',
    ticket.status ?? '',
    ticket.priority ?? '',
    ticket.pumpPlacementDepth ?? '',
    ticket.cableLength ?? '',
    ticket.serviceCenter?.name ?? '',
    ticket.serviceCenter?.centerCode ?? ticket.assignedServiceCenter ?? '',
  ];
}

async function exportTicketsToCsv() {
  const options = parseArgs(process.argv.slice(2));
  const where = buildWhereClause(options);

  const defaultFilename = `tickets_export_${moment().format('YYYYMMDD_HHmmss')}.csv`;
  const outputPath = path.resolve(process.cwd(), options.out || defaultFilename);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const stream = fs.createWriteStream(outputPath, { encoding: 'utf8' });
  // Write UTF-8 BOM for clean Excel import
  stream.write('\uFEFF');
  stream.write(CSV_HEADERS.map(escapeCsvValue).join(',') + '\n');

  const BATCH_SIZE = 1000;
  let lastId = 0;
  let totalExported = 0;

  while (true) {
    const tickets = await prisma.ticket.findMany({
      where: {
        ...where,
        id: { gt: lastId },
      },
      take: BATCH_SIZE,
      orderBy: { id: 'asc' },
      select: {
        id: true,
        ticketCode: true,
        createdAt: true,
        updatedAt: true,
        village: true,
        block: true,
        customerName: true,
        farmerName: true,
        controllerNo: true,
        imei: true,
        hp: true,
        motorType: true,
        faultCode: true,
        faultType: true,
        description: true,
        status: true,
        priority: true,
        pumpPlacementDepth: true,
        cableLength: true,
        assignedServiceCenter: true,
        createdByUser: {
          select: {
            name: true,
            phone: true,
            role: true,
          },
        },
        state: {
          select: {
            name: true,
          },
        },
        motorhp: {
          select: {
            label: true,
          },
        },
        serviceCenter: {
          select: {
            name: true,
            centerCode: true,
          },
        },
      },
    });

    if (tickets.length === 0) break;

    for (const ticket of tickets) {
      const row = mapTicketToRow(ticket).map(escapeCsvValue).join(',');
      if (!stream.write(row + '\n')) {
        await new Promise((resolve) => stream.once('drain', resolve));
      }
      totalExported += 1;
    }

    lastId = tickets[tickets.length - 1].id;
    if (tickets.length < BATCH_SIZE) break;
  }

  await new Promise((resolve, reject) => {
    stream.on('finish', resolve);
    stream.on('error', reject);
    stream.end();
  });

  console.log(`Exported ${totalExported} ticket(s) to: ${outputPath}`);
}

exportTicketsToCsv()
  .catch((err) => {
    console.error('Failed to export tickets to CSV:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
