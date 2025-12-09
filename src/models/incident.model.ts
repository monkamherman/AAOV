import {
  IncidentStatus,
  MediaType,
  PrismaClient,
  Source,
} from "@prisma/client";

const prisma = new PrismaClient();

export interface CreateIncidentData {
  userId: string;
  source: Source;
  type: MediaType;
  content?: string;
  mediaUrl?: string;
  severity?: number;
  tags?: string[];
  detectedModels?: Array<{
    model: string;
    score: number;
  }>;
}

export interface IncidentQuery {
  userId?: string;
  source?: Source | Source[];
  type?: MediaType | MediaType[];
  status?: IncidentStatus | IncidentStatus[];
  page?: number;
  limit?: number;
  startDate?: Date;
  endDate?: Date;
  severityMin?: number;
  severityMax?: number;
}

class IncidentModel {
  // Créer un nouvel incident
  async create(data: CreateIncidentData) {
    return await prisma.incident.create({
      data: {
        userId: data.userId,
        source: data.source,
        type: data.type,
        content: data.content,
        mediaUrl: data.mediaUrl,
        severity: data.severity,
        tags: data.tags || [],
        detectedModels: data.detectedModels || [],
        status: "PENDING",
      },
      include: {
        user: {
          select: {
            id: true,
            sessionId: true,
            pseudo: true,
          },
        },
      },
    });
  }

  // Récupérer un incident par ID
  async findById(id: string) {
    return await prisma.incident.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            sessionId: true,
            pseudo: true,
          },
        },
        evidence: true,
        feedback: true,
      },
    });
  }

  // Lister les incidents avec filtres
  async findMany(query: IncidentQuery = {}) {
    const {
      userId,
      source,
      type,
      status,
      page = 1,
      limit = 10,
      startDate,
      endDate,
      severityMin,
      severityMax,
    } = query;

    const skip = (page - 1) * limit;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};

    if (userId) where.userId = userId;

    // Gérer les filtres simples et multiples
    if (source) {
      if (Array.isArray(source)) {
        where.source = { in: source };
      } else {
        where.source = source;
      }
    }

    if (type) {
      if (Array.isArray(type)) {
        where.type = { in: type };
      } else {
        where.type = type;
      }
    }

    if (status) {
      if (Array.isArray(status)) {
        where.status = { in: status };
      } else {
        where.status = status;
      }
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = startDate;
      if (endDate) where.createdAt.lte = endDate;
    }

    if (severityMin !== undefined || severityMax !== undefined) {
      where.severity = {};
      if (severityMin !== undefined) where.severity.gte = severityMin;
      if (severityMax !== undefined) where.severity.lte = severityMax;
    }

    const [incidents, total] = await Promise.all([
      prisma.incident.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: {
              id: true,
              sessionId: true,
              pseudo: true,
            },
          },
        },
      }),
      prisma.incident.count({ where }),
    ]);

    return {
      incidents,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  // Mettre à jour un incident
  async update(
    id: string,
    data: Partial<CreateIncidentData> & { status?: IncidentStatus }
  ) {
    return await prisma.incident.update({
      where: { id },
      data,
      include: {
        user: {
          select: {
            id: true,
            sessionId: true,
            pseudo: true,
          },
        },
      },
    });
  }

  // Supprimer un incident
  async delete(id: string) {
    return await prisma.incident.delete({
      where: { id },
    });
  }

  // Statistiques des incidents
  async getStats(userId?: string) {
    const where = userId ? { userId } : {};

    const [total, byStatus, bySource, byType, recentCount] = await Promise.all([
      prisma.incident.count({ where }),

      prisma.incident.groupBy({
        by: ["status"],
        where,
        _count: true,
      }),

      prisma.incident.groupBy({
        by: ["source"],
        where,
        _count: true,
      }),

      prisma.incident.groupBy({
        by: ["type"],
        where,
        _count: true,
      }),

      prisma.incident.count({
        where: {
          ...where,
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60 * 1000), // 24 dernières heures
          },
        },
      }),
    ]);

    return {
      total,
      byStatus,
      bySource,
      byType,
      recentCount,
    };
  }
}

export default new IncidentModel();
