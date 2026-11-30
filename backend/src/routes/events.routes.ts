import { Router } from "express";
import { RSVPStatus } from "@prisma/client";
import { z } from "zod";
import { authenticate, authenticateOptional, requireAdmin } from "../middlewares/auth.middleware";
import { EventVisibility, EventStatus } from "../types/enums";
import {
  rsvpEvent,
  rsvpGuestEvent,
  cancelRsvp,
  listAttendees,
  publishEvent,
  archiveEvent,
  generateICalFeed,
  getEventWithStats,
} from "../services/events.service";
import prisma from "../prisma";
const router = Router();

// --- Zod schema za validaciju ---
const dateStr = z.string().refine((v) => !Number.isNaN(new Date(v).getTime()), "Neispravan datum");

const baseEventSchema = z.object({
  title: z.string().trim().min(1, "Naslov je obavezan").max(200),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug: mala slova, brojevi i crtice"),
  description: z.string().max(10000),
  start_time: dateStr,
  end_time: dateStr,
  timezone: z.string().min(1).max(64),
  location: z.string().max(300),
  venue_id: z.number().int().nullable().optional(),
  capacity: z.number().int().positive("Kapacitet mora biti pozitivan").nullable().optional(),
  visibility: z.nativeEnum(EventVisibility),
  status: z.nativeEnum(EventStatus),
});

const endAfterStart = (d: { start_time?: string; end_time?: string }) =>
  !d.start_time || !d.end_time || new Date(d.end_time) > new Date(d.start_time);

const eventSchema = baseEventSchema.refine(endAfterStart, {
  message: "Kraj mora biti poslije početka",
  path: ["end_time"],
});
const eventPatchSchema = baseEventSchema.partial().refine(endAfterStart, {
  message: "Kraj mora biti poslije početka",
  path: ["end_time"],
});

const isUniqueError = (e: any) => e?.code === "P2002";
const isNotFound = (e: any) => e?.code === "P2025";

// --- POST /api/events (admin only) ---
router.post("/", authenticate, requireAdmin, async (req, res) => {
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.issues });

  try {
    const eventData = { ...parsed.data, created_by: req.user!.id } as any;
    if (eventData.start_time) eventData.start_time = new Date(eventData.start_time);
    if (eventData.end_time) eventData.end_time = new Date(eventData.end_time);

    const event = await prisma.events.create({ data: eventData });
    res.status(201).json(event);
  } catch (err) {
    if (isUniqueError(err)) return res.status(409).json({ error: "Događaj sa ovim slug-om već postoji" });
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

// --- GET /api/events ---
router.get("/", async (req, res) => {
  const { startDate, endDate, search } = req.query;

  try {
    // javna lista: samo objavljeni događaji i bez Private; admin koristi /api/admin/events
    const events = await prisma.events.findMany({
      orderBy: { start_time: "asc" },
      where: {
        status: EventStatus.Published,
        visibility: { not: EventVisibility.Private },
        deleted: false,
        start_time: startDate && !Number.isNaN(Date.parse(startDate as string)) ? { gte: new Date(startDate as string) } : undefined,
        end_time: endDate && !Number.isNaN(Date.parse(endDate as string)) ? { lte: new Date(endDate as string) } : undefined,
        OR: search
          ? [
              { title: { contains: String(search).slice(0, 100), mode: "insensitive" } },
              { description: { contains: String(search).slice(0, 100), mode: "insensitive" } },
            ]
          : undefined,
      },
    });
    res.json(events);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

// --- GET /api/events/calendar (svi publisovani eventi) ---
router.get("/calendar", async (req, res) => {
  try {
    const icsData = await generateICalFeed();
    res.setHeader("Content-Type", "text/calendar");
    res.send(icsData);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// --- GET /api/events/:id sa statistikama ---
router.get("/:id", authenticateOptional, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid id" });
  try {
    const event = await getEventWithStats(id);
    // Draft/Archived/Private se ne prikazuju javno (admin ih vidi preko admin ruta)
    const isAdmin = req.user?.role === "admin";
    if (!isAdmin && (event.status !== EventStatus.Published || event.visibility === EventVisibility.Private)) {
      return res.status(404).json({ error: "Event not found" });
    }
    res.json(event);
  } catch (err: any) {
    console.error(err);
    if (err.message === "Event not found") {
      res.status(404).json({ error: "Event not found" });
    } else {
      res.status(500).json({ error: "Database error" });
    }
  }
});

// --- PATCH /api/events/:id (admin only) ---
router.patch("/:id", authenticate, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = eventPatchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ errors: parsed.error.issues });

  try {
    const dataToUpdate = { ...parsed.data } as any;
    if (dataToUpdate.start_time) dataToUpdate.start_time = new Date(dataToUpdate.start_time);
    if (dataToUpdate.end_time) dataToUpdate.end_time = new Date(dataToUpdate.end_time);

    const updated = await prisma.events.update({
      where: { id },
      data: dataToUpdate,
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    if (isUniqueError(err)) return res.status(409).json({ error: "Događaj sa ovim slug-om već postoji" });
    if (isNotFound(err)) return res.status(404).json({ error: "Event not found" });
    res.status(500).json({ error: "Database error" });
  }
});

// --- DELETE /api/events/:id (admin only, soft delete) ---
router.delete("/:id", authenticate, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);

  try {
    const deleted = await prisma.events.update({
      where: { id },
      data: { status: EventStatus.Archived },
    });
    res.json({ message: "Događaj arhiviran", event: deleted });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error or event not found" });
  }
});

// --- POST /api/events/:id/rsvp ---
router.post("/:id/rsvp", authenticate, async (req, res) => {
  const userId = req.user!.id;
  const eventId = Number(req.params.id);

  try {
    const registration = await rsvpEvent(userId, eventId);
    res.json(registration);
  } catch (err: any) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

// --- POST /api/events/:id/rsvp/guest ---
// Guest RSVP (bez autentifikacije)
router.post("/:id/rsvp/guest", async (req, res) => {
  const eventId = Number(req.params.id);
  const { firstName, lastName, email } = req.body;

  if (!firstName || !lastName || !email) {
    return res.status(400).json({
      error: "Ime, prezime i email su obavezni",
    });
  }

  try {
    const registration = await rsvpGuestEvent(eventId, {
      firstName,
      lastName,
      email,
    });

    res.json(registration);
  } catch (err: any) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

// --- DELETE /api/events/:id/rsvp ---
router.delete("/:id/rsvp", authenticate, async (req, res) => {
  const userId = req.user!.id;
  const eventId = Number(req.params.id);

  try {
    await cancelRsvp(userId, eventId);
    res.json({ message: "RSVP canceled" });
  } catch (err: any) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

// --- GET /api/events/:id/rsvp/me ---
// vraća event_registration za ulogovanog usera ili null
router.get("/:id/rsvp/me", authenticate, async (req, res) => {
  const userId = req.user!.id;
  const eventId = Number(req.params.id);

  try {
    const registration = await prisma.event_registration.findUnique({
      where: { user_id_event_id: { user_id: userId, event_id: eventId } },
      include: { users: true }, 
    });

    res.json(registration || null);
  } catch (err: any) {
    console.error("Error fetching user registration:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// --- GET /api/events/:id/attendees (admin only) ---
router.get("/:id/attendees", authenticate, requireAdmin, async (req, res) => {
  const eventId = Number(req.params.id);
  const status = req.query.status as RSVPStatus | undefined;

  try {
    const attendees = await listAttendees(eventId, status);
    res.json(attendees);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// --- POST /api/events/:id/publish (admin only) ---
router.post("/:id/publish", authenticate, requireAdmin, async (req, res) => {
  const eventId = Number(req.params.id);
  try {
    const updated = await publishEvent(eventId);
    res.json(updated);
  } catch (err: any) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

// --- POST /api/events/:id/archive (admin only) ---
router.post("/:id/archive", authenticate, requireAdmin, async (req, res) => {
  const eventId = Number(req.params.id);
  try {
    const updated = await archiveEvent(eventId);
    res.json(updated);
  } catch (err: any) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

// --- GET /api/events/calendar ---
router.get("/:id/calendar", async (req, res) => {
  const eventId = Number(req.params.id);
  try {
    const icsData = await generateICalFeed(eventId); // ovo vraća string ICS

    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=event_${eventId}.ics`
    );
    res.send(icsData); // send kao string
  } catch (err: any) {
    console.error(err);
    res.status(500).send("Error generating calendar");
  }
});


export default router;