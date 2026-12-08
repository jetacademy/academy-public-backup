import { describe, it, expect, vi, beforeEach } from "vitest";

const mockPrisma = vi.hoisted(() => ({
  programBatch: {
    findUnique: vi.fn(),
  },
  registration: {
    findFirst: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  user: {
    findFirst: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/lib/member-auth", () => ({ createMemberSession: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/wa", () => ({
  normalizeWa: (raw: string) => {
    const n = raw.replace(/[^0-9]/g, "");
    if (n.startsWith("0")) return "62" + n.slice(1);
    return n;
  },
  sendWa: vi.fn().mockResolvedValue(true),
  msgInhouseParticipantWelcome: vi.fn(() => "Welcome in-house"),
}));
vi.mock("@/lib/email", () => ({
  sendEmail: vi.fn().mockResolvedValue(undefined),
  getWelcomeEmailHtml: vi.fn(() => "<p>Welcome</p>"),
}));
vi.mock("@/lib/background", () => ({
  runAfterResponse: (_label: string, fn: () => Promise<unknown>) => {
    void fn();
  },
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: () => ({ ok: true }),
}));

import { POST } from "@/app/api/inhouse/join/route";

function makeReq(body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/inhouse/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeInhouseBatch(overrides: Record<string, unknown> = {}) {
  return {
    id: "batch-ih-1",
    programId: "prog-1",
    batchType: "INHOUSE",
    isActive: true,
    hasOffline: true,
    offlineVenue: "Kantor PT Maju",
    waGroupLink: "https://chat.whatsapp.com/abc",
    inhouseCompany: "PT Maju Bersama",
    inhouseQuota: 10,
    inhouseInviteToken: "secret-token-123",
    scheduleAt: new Date(Date.now() + 86400_000),
    program: { id: "prog-1", title: "Zero Human Company" },
    ...overrides,
  };
}

describe("POST /api/inhouse/join", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 404 when invite token is not found or batch is not INHOUSE", async () => {
    mockPrisma.programBatch.findUnique.mockResolvedValue(null);
    const res = await POST(
      makeReq({
        token: "invalid",
        name: "Budi Santoso",
        email: "budi@ptmaju.co.id",
        whatsapp: "081234567890",
      })
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 when INHOUSE batch is inactive", async () => {
    mockPrisma.programBatch.findUnique.mockResolvedValue(makeInhouseBatch({ isActive: false }));
    const res = await POST(
      makeReq({
        token: "secret-token-123",
        name: "Budi Santoso",
        email: "budi@ptmaju.co.id",
        whatsapp: "081234567890",
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when quota is full for a new participant", async () => {
    mockPrisma.programBatch.findUnique.mockResolvedValue(makeInhouseBatch({ inhouseQuota: 5 }));
    mockPrisma.registration.findFirst.mockResolvedValue(null);
    mockPrisma.registration.count.mockResolvedValue(5);

    const res = await POST(
      makeReq({
        token: "secret-token-123",
        name: "Peserta Keenam",
        email: "six@ptmaju.co.id",
        whatsapp: "081234567899",
      })
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain("penuh");
  });

  it("creates PAID registration for valid participant within quota", async () => {
    mockPrisma.programBatch.findUnique.mockResolvedValue(makeInhouseBatch({ inhouseQuota: 10 }));
    mockPrisma.registration.findFirst.mockResolvedValue(null);
    mockPrisma.registration.count.mockResolvedValue(3);
    mockPrisma.user.findFirst.mockResolvedValue({ id: "user-1" });
    mockPrisma.registration.create.mockResolvedValue({ id: "reg-1" });

    const res = await POST(
      makeReq({
        token: "secret-token-123",
        name: "Siti Aminah",
        email: "siti@ptmaju.co.id",
        whatsapp: "081234567891",
        division: "Marketing",
      })
    );
    expect(res.status).toBe(200);
    expect(mockPrisma.registration.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          batchId: "batch-ih-1",
          status: "PAID",
          institution: "PT Maju Bersama — Marketing",
        }),
      })
    );
  });

  it("allows idempotent re-join for existing participant even when quota is full", async () => {
    mockPrisma.programBatch.findUnique.mockResolvedValue(makeInhouseBatch({ inhouseQuota: 5 }));
    mockPrisma.registration.findFirst.mockResolvedValueOnce({ id: "reg-existing", status: "PAID" });
    mockPrisma.user.findFirst.mockResolvedValue({ id: "user-1" });
    mockPrisma.registration.update.mockResolvedValue({ id: "reg-existing" });

    const res = await POST(
      makeReq({
        token: "secret-token-123",
        name: "Siti Aminah",
        email: "siti@ptmaju.co.id",
        whatsapp: "081234567891",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.alreadyJoined).toBe(true);
    expect(mockPrisma.registration.update).toHaveBeenCalled();
  });
});

