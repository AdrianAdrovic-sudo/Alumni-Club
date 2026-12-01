// src/controllers/users.controller.ts
import { Request, Response } from "express";
import prisma from "../prisma";
import bcrypt from "bcryptjs";

export async function searchUsers(req: Request, res: Response) {
  const query = String(req.query.query || "").trim();

  if (!query || query.length < 2) {
    return res.json({ users: [] });
  }

  const users = await prisma.users.findMany({
    where: {
      is_active: true,
      OR: [
        { username: { contains: query, mode: "insensitive" } },
        { first_name: { contains: query, mode: "insensitive" } },
        { last_name: { contains: query, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      username: true,
      first_name: true,
      last_name: true,
    },
    take: 10,
    orderBy: { username: "asc" },
  });

  return res.json({ users });
}

// vrati profil ulogovanog korisnika
export async function getMyProfile(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const user = await prisma.users.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        username: true,
        email: true,
        first_name: true,
        last_name: true,
        enrollment_year: true,
        occupation: true,
        profile_picture: true,
        work_location: true,
        is_public: true,
        cv_url: true,
        position: true,
        study_level: true,
        study_direction: true,
        role: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json(user);
  } catch (error) {
    console.error("getMyProfile error:", error);
    return res.status(500).json({ message: "Failed to load profile" });
  }
}

// ažuriraj profil ulogovanog korisnika (tekstualna polja + URL-ovi)
export async function updateMyProfile(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const body: any = req.body;
    const data: any = {};

    // Username validacija
    const username = body.username;
    if (username !== undefined) {
      if (typeof username !== "string" || !username.trim()) {
        return res.status(400).json({ message: "Username is required" });
      }
      if (!/^[A-Za-z0-9._-]{3,50}$/.test(username.trim())) {
        return res.status(400).json({ message: "Username: 3-50 karaktera (slova, brojevi, . _ -)" });
      }
      
      // Provjeri da li username već postoji (osim za trenutnog korisnika)
      const existingUser = await prisma.users.findFirst({
        where: {
          username: username.trim(),
          id: { not: req.user.id }
        }
      });

      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }

      data.username = username.trim();
    }

    // Email validacija
    const email = body.email;
    if (email !== undefined) {
      if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (email.trim().length > 254 || !emailRegex.test(email.trim())) {
        return res.status(400).json({ message: "Invalid email format" });
      }

      // Provjeri da li email već postoji (osim za trenutnog korisnika)
      const existingUser = await prisma.users.findFirst({
        where: {
          email: email.trim(),
          id: { not: req.user.id }
        }
      });

      if (existingUser) {
        return res.status(400).json({ message: "Email already exists" });
      }

      data.email = email.trim();
    }

    // helperi: undefined = ne diraj, prazan string = obriši (null), inače trim + max dužina
    const text = (v: unknown, max: number) =>
      typeof v === "string" ? v.trim().slice(0, max) : undefined;
    const optional = (v: unknown, max: number) => {
      const t = text(v, max);
      return t === undefined ? undefined : t === "" ? null : t;
    };

    // Ime / prezime su obavezna: prazna vrijednost se odbija
    const firstName = text(body.ime ?? body.first_name, 50);
    if (firstName !== undefined) {
      if (!firstName) return res.status(400).json({ message: "Ime je obavezno" });
      data.first_name = firstName;
    }
    const lastName = text(body.prezime ?? body.last_name, 50);
    if (lastName !== undefined) {
      if (!lastName) return res.status(400).json({ message: "Prezime je obavezno" });
      data.last_name = lastName;
    }

    // Godina završetka
    const yearRaw = body.godinaZavrsetka ?? body.enrollment_year;
    if (yearRaw !== undefined && yearRaw !== null && yearRaw !== "") {
      const y = Number(yearRaw);
      if (!Number.isInteger(y) || y < 1990 || y > new Date().getFullYear() + 8) {
        return res.status(400).json({ message: "Neispravna godina" });
      }
      data.enrollment_year = y;
    }

    // Opciona polja: prazan string briše vrijednost
    const position = optional(body.pozicija, 100);
    if (position !== undefined) data.position = position;
    const studyLevel = optional(body.nivoStudija, 100);
    if (studyLevel !== undefined) data.study_level = studyLevel;
    const studyDirection = optional(body.smjer, 150);
    if (studyDirection !== undefined) data.study_direction = studyDirection;
    const occupation = optional(body.firma ?? body.occupation, 150);
    if (occupation !== undefined) data.occupation = occupation;
    const workLocation = optional(body.mjestoRada, 150);
    if (workLocation !== undefined) data.work_location = workLocation;

    // Javni/privatan profil
    const isPublic = body.javniProfil ?? body.is_public;
    if (typeof isPublic === "boolean") {
      data.is_public = isPublic;
    }

    // URL-ovi: samo interne /uploads putanje ili http(s) (blokira javascript: i sl.)
    const safeUrl = (v: unknown) => {
      const t = optional(v, 500);
      if (t === undefined || t === null) return t;
      if (t.startsWith("/uploads/") || /^https?:\/\//i.test(t)) return t;
      return "__invalid__";
    };
    const profilePicture = safeUrl(body.profile_picture ?? body.slika ?? body.slikaProfila);
    if (profilePicture === "__invalid__") return res.status(400).json({ message: "Neispravan URL slike" });
    if (profilePicture !== undefined) data.profile_picture = profilePicture;

    const cvUrl = safeUrl(body.cvUrl ?? body.cv_url ?? body.cv);
    if (cvUrl === "__invalid__") return res.status(400).json({ message: "Neispravan URL CV-a" });
    if (cvUrl !== undefined) data.cv_url = cvUrl;

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "No valid fields to update" });
    }

    const updated = await prisma.users.update({
      where: { id: req.user.id },
      data,
      select: {
        id: true,
        username: true,
        email: true,
        first_name: true,
        last_name: true,
        enrollment_year: true,
        occupation: true,
        profile_picture: true,
        work_location: true,
        is_public: true,
        cv_url: true,
        position: true,
        study_level: true,
        study_direction: true,
        role: true,
        is_active: true,
        created_at: true,
        updated_at: true,
      },
    });

    return res.json(updated);
  } catch (error) {
    console.error("updateMyProfile error:", error);
    return res.status(500).json({ message: "Failed to update profile" });
  }
}

// upload avatar handler (za fajl upload)
export async function uploadAvatarHandler(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (!req.file) {
    return res.status(400).json({ message: "No file uploaded" });
  }

  try {
    const relativePath = `/uploads/avatars/${req.file.filename}`;

    const updated = await prisma.users.update({
      where: { id: req.user.id },
      data: {
        profile_picture: relativePath,
      },
      select: {
        id: true,
        profile_picture: true,
      },
    });

    return res.json(updated);
  } catch (error) {
    console.error("uploadAvatarHandler error:", error);
    return res.status(500).json({ message: "Failed to upload avatar" });
  }
}

export async function uploadCvHandler(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (!req.file) {
    return res.status(400).json({ message: "No file uploaded" });
  }

  try {
    const relativePath = `/uploads/cv/${req.file.filename}`;

    const updated = await prisma.users.update({
      where: { id: req.user.id },
      data: {
        cv_url: relativePath,
      },
      select: {
        id: true,
        cv_url: true,
      },
    });

    return res.json(updated);
  } catch (error) {
    console.error("uploadCvHandler error:", error);
    return res.status(500).json({ message: "Failed to upload CV" });
  }
}

// promjena šifre — zahtijeva trenutnu šifru
export async function changePassword(req: Request, res: Response) {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: "Trenutna i nova šifra su obavezne." });
  }

  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 72) {
    return res.status(400).json({ message: "Nova šifra mora imati između 8 i 72 karaktera." });
  }

  // Šifra mora sadržavati slova i brojeve
  if (!/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return res.status(400).json({
      message: "Nova šifra mora sadržavati i slova i brojeve.",
    });
  }

  try {
    const user = await prisma.users.findUnique({
      where: { id: req.user.id },
      select: { password_hash: true },
    });

    if (!user) {
      return res.status(404).json({ message: "Korisnik nije pronađen." });
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      return res.status(400).json({ message: "Trenutna šifra nije ispravna." });
    }

    const newHash = await bcrypt.hash(newPassword, 10);

    await prisma.users.update({
      where: { id: req.user.id },
      data: { password_hash: newHash },
    });

    return res.json({ message: "Šifra je uspješno promijenjena." });
  } catch (error) {
    console.error("changePassword error:", error);
    return res.status(500).json({ message: "Došlo je do greške." });
  }
}
