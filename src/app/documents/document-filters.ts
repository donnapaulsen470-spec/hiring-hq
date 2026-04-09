import type { Prisma } from "@prisma/client";

export interface DocumentFilterOptions {
  search?: string;
  ndaStatus?: string;
}

export function buildCandidateDocumentsWhere(options: DocumentFilterOptions = {}): Prisma.CandidateWhereInput {
  const where: Prisma.CandidateWhereInput = {
    deletedAt: null,
    OR: [
      { ndaRecord: { is: { signedPdfPath: { not: null } } } },
      { backgroundVerification: { is: { payslips: { some: {} } } } },
      { backgroundVerification: { is: { references: { some: { respondedAt: { not: null } } } } } },
    ],
  };

  const andConditions: Prisma.CandidateWhereInput[] = [];

  if (options.search?.trim()) {
    const term = options.search.trim();
    andConditions.push({
      OR: [
        { firstName: { contains: term, mode: "insensitive" } },
        { lastName: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
      ],
    });
  }

  if (options.ndaStatus) {
    const now = new Date();
    switch (options.ndaStatus) {
      case "signed":
        andConditions.push({ ndaRecord: { is: { acceptedAt: { not: null } } } });
        break;
      case "pending":
        andConditions.push({ ndaRecord: { is: { acceptedAt: null, tokenExpiresAt: { gt: now } } } });
        break;
      case "expired":
        andConditions.push({ ndaRecord: { is: { acceptedAt: null, tokenExpiresAt: { lt: now } } } });
        break;
      case "not_started":
        andConditions.push({ ndaRecord: null });
        break;
    }
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  return where;
}
