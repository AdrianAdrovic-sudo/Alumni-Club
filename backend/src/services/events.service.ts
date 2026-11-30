import { RSVPStatus, EventStatus, EventVisibility  } from "@prisma/client";
import { createEvents } from "ics";
import prisma from "../prisma";

/**
 * RSVP (ulogovani korisnik)
 */
export async function rsvpEvent(userId: number, eventId: number) {
  const event = await prisma.events.findUnique({
    where: { id: eventId },
    include: { event_registration: true },
  });
  if (!event) throw new Error("Event not found");
  if (event.status !== EventStatus.Published) {
    throw new Error("Događaj nije otvoren za prijave");
  }
  if (event.visibility === EventVisibility.Private) {
    throw new Error("Prijava nije moguća za ovaj događaj");
  }
  if (event.end_time < new Date()) {
    throw new Error("Događaj je završen");
  }

  const user = await prisma.users.findUnique({ where: { id: userId } });
  if (!user || !user.is_active) throw new Error("User not found");

  const existing = event.event_registration.find((e) => e.user_id === userId);

  // brojimo samo druge učesnike: ponovni RSVP ne smije prebaciti korisnika na Waitlist
  const goingCount = event.event_registration.filter(
    (e) => e.rsvp === RSVPStatus.Going && e.user_id !== userId
  ).length;

  const rsvpStatus =
    existing?.rsvp === RSVPStatus.Going
      ? RSVPStatus.Going
      : event.capacity && goingCount >= event.capacity
      ? RSVPStatus.Waitlist
      : RSVPStatus.Going;

  const registration = await prisma.event_registration.upsert({
    where: {
      user_id_event_id: {
        user_id: userId,
        event_id: eventId,
      },
    },
    update: { rsvp: rsvpStatus },
    create: {
      user_id: userId,
      event_id: eventId,
      rsvp: rsvpStatus,
    },
  });

  await prisma.outbox_emails.create({
    data: {
      to: user.email,
      user_id: userId,
      event_id: eventId,
      subject: `RSVP Confirmation: ${event.title}`,
      body: `You have successfully RSVP'd as ${rsvpStatus} for "${event.title}"`,
    },
  });

  return registration;
}

/**
 * Cancel RSVP (ulogovani korisnik)
 */
export async function cancelRsvp(userId: number, eventId: number) {
  const event = await prisma.events.findUnique({
    where: { id: eventId },
    include: { event_registration: { orderBy: { registered_at: "asc" } } },
  });
  if (!event) throw new Error("Event not found");

  await prisma.event_registration.deleteMany({
    where: { user_id: userId, event_id: eventId },
  });

  const goingCount = event.event_registration.filter(
    (e) => e.rsvp === RSVPStatus.Going && e.user_id !== userId
  ).length;

  if (event.capacity && goingCount < event.capacity) {
    const nextOnWaitlist = await prisma.event_registration.findFirst({
      where: {
        event_id: eventId,
        rsvp: RSVPStatus.Waitlist,
      },
      orderBy: { registered_at: "asc" },
    });

    if (nextOnWaitlist) {
      await prisma.event_registration.update({
        where: { id: nextOnWaitlist.id },
        data: { rsvp: RSVPStatus.Going },
      });

      if (nextOnWaitlist.user_id) {
        const promotedUser = await prisma.users.findUnique({
          where: { id: nextOnWaitlist.user_id },
        });

        if (promotedUser) {
          await prisma.outbox_emails.create({
            data: {
              to: promotedUser.email,
              user_id: promotedUser.id,
              event_id: eventId,
              subject: `RSVP Update: spot available`,
              body: `A spot opened up for "${event.title}". Your status is now Going.`,
            },
          });
        }
      }
    }
  }

  return true;
}

/**
 * Guest RSVP (samo PUBLIC događaji)
 */
export async function rsvpGuestEvent(
  eventId: number,
  guest: {
    firstName: string;
    lastName: string;
    email: string;
  }
) {
  const event = await prisma.events.findUnique({
    where: { id: eventId },
    include: { event_registration: true },
  });

  if (!event) {
    throw new Error("Event not found");
  }

  if (event.status !== EventStatus.Published) {
    throw new Error("Događaj nije otvoren za prijave");
  }

  const email = guest.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error("Neispravan email");
  }
  const firstName = guest.firstName.trim().slice(0, 50);
  const lastName = guest.lastName.trim().slice(0, 50);
  if (!firstName || !lastName) {
    throw new Error("Ime i prezime su obavezni");
  }

  if (event.event_registration.some((r) => (r.guest_email || "").toLowerCase() === email)) {
    throw new Error("Ovaj email je već prijavljen na događaj");
  }

  // Guest RSVP dozvoljen samo za PUBLIC evente
  if (event.visibility !== "Public") {
    throw new Error("Guest RSVP not allowed for this event");
  }

  // Guest NE IDE na waitlist → ako je puno, zabrani
  if (event.capacity !== null) {
    const goingCount = event.event_registration.filter(
      (r) => r.rsvp === "Going"
    ).length;

    if (goingCount >= event.capacity) {
      throw new Error(
        "Događaj je popunjen. Prijava za goste nije moguća."
      );
    }
  }

  // Upis guest RSVP-a
  const registration = await prisma.event_registration.create({
    data: {
      event_id: eventId,
      user_id: null, // gost nema user nalog
      rsvp: "Going",
      guest_first_name: firstName,
      guest_last_name: lastName,
      guest_email: email,
    },
  });

  return registration;
}


/**
 * Lista učesnika (admin)
 */
export async function listAttendees(eventId: number, status?: RSVPStatus) {
  return prisma.event_registration.findMany({
    where: {
      event_id: eventId,
      ...(status ? { rsvp: status } : {}),
    },
    include: {
      users: true,
    },
    orderBy: {
      registered_at: "asc",
    },
  });
}

/**
 * Publish event
 */
export async function publishEvent(eventId: number) {
  return prisma.events.update({
    where: { id: eventId },
    data: { status: EventStatus.Published },
  });
}

/**
 * Archive event
 */
export async function archiveEvent(eventId: number) {
  return prisma.events.update({
    where: { id: eventId },
    data: { status: EventStatus.Archived },
  });
}

/**
 * Generate iCal feed
 */
export async function generateICalFeed(eventId?: number) {
  const events = await prisma.events.findMany({
    where: {
      status: EventStatus.Published,
      deleted: false,
      ...(eventId ? { id: eventId } : {}),
    },
  });

  if (!events.length) {
    // prazan, ali validan kalendar umjesto null
    return "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Alumni Club//EN\r\nEND:VCALENDAR\r\n";
  }

  const toUtc = (d: Date): [number, number, number, number, number] => [
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
  ];
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

  const icsEvents = events.map((ev) => ({
    start: toUtc(ev.start_time),
    end: toUtc(ev.end_time),
    startInputType: "utc",
    startOutputType: "utc",
    endInputType: "utc",
    endOutputType: "utc",
    title: ev.title || "",
    description: ev.description || "",
    location: ev.location || "",
    url: `${frontendUrl}/events/${ev.id}`,
  }));

  const { error, value } = createEvents(icsEvents as any);
  if (error) throw error;

  return value;
}

/**
 * Event stats
 */
export async function getEventWithStats(eventId: number) {
  const event = await prisma.events.findUnique({
    where: { id: eventId },
    include: { event_registration: true },
  });

  if (!event) throw new Error("Event not found");

  const goingCount = event.event_registration.filter(
    (e) => e.rsvp === RSVPStatus.Going
  ).length;

  const waitlistCount = event.event_registration.filter(
    (e) => e.rsvp === RSVPStatus.Waitlist
  ).length;

  const remainingSeats = event.capacity
    ? Math.max(0, event.capacity - goingCount)
    : 0;

  return {
    ...event,
    goingCount,
    waitlistCount,
    remainingSeats,
  };
}
