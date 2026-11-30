// backend/src/controllers/enroll.controller.ts
import { Request, Response } from "express";
import prisma from "../prisma";
import { mailTransporter } from "../config/mail";
import bcrypt from "bcryptjs";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Generira username iz imena i prezimena, dodaje broj ako već postoji */
async function generateUsername(firstName: string, lastName: string): Promise<string> {
  const base = `${firstName.toLowerCase().replace(/\s+/g, "")}.${lastName.toLowerCase().replace(/\s+/g, "")}`;
  // ukloni dijakritike i specijalne znakove
  const clean = base.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.]/g, "");

  let candidate = clean;
  let counter = 1;

  while (true) {
    const exists = await prisma.users.findFirst({ where: { username: candidate } });
    if (!exists) return candidate;
    candidate = `${clean}${counter}`;
    counter++;
  }
}

/** Generira random šifru */
// Šifra se više ne koristi (password = username), ali ostavljamo za eventualnu buduću upotrebu

export const sendEnrollApplication = async (req: Request, res: Response) => {
  const first_name = (req.body?.first_name || "").trim();
  const last_name = (req.body?.last_name || "").trim();
  const email = (req.body?.email || "").trim();
  const enrollment_year = Number(req.body?.enrollment_year);
  const message = (req.body?.message || "").trim();

  // Validacija
  if (!first_name || !last_name || !email || !enrollment_year) {
    return res.status(400).json({ error: "Ime, prezime, email i godina upisa su obavezni." });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Nevažeća email adresa." });
  }
  if (enrollment_year < 1990 || enrollment_year > new Date().getFullYear()) {
    return res.status(400).json({ error: "Neispravna godina upisa." });
  }

  try {
    // Provjeri da li email već postoji
    const existingUser = await prisma.users.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(409).json({ error: "Korisnik sa ovim emailom već postoji." });
    }

    // Generisanje kredencijala — šifra = username (korisnik je treba promijeniti)
    const username = await generateUsername(first_name, last_name);
    const plainPassword = username;
    const password_hash = await bcrypt.hash(plainPassword, 10);

    const subject = `[Enroll] Nova prijava: ${first_name} ${last_name}`;

    // Kreiranje naloga i contact_inquiries u transakciji
    const [newUser] = await prisma.$transaction([
      prisma.users.create({
        data: {
          first_name,
          last_name,
          email,
          username,
          password_hash,
          enrollment_year,
          role: "user",
          is_active: true,
        },
      }),
      prisma.contact_inquiries.create({
        data: {
          full_name: `${first_name} ${last_name}`,
          email,
          subject,
          message: message || "(bez poruke)",
        },
      }),
    ]);

    const from = process.env.FROM_EMAIL;
    const adminTo = process.env.ENROLL_TO || process.env.CONTACT_INBOX_EMAIL || from;

    if (!from || !adminTo) {
      return res.status(500).json({ error: "Email konfiguracija nije ispravna." });
    }

    // Email korisniku sa kredencijalima
    await mailTransporter.sendMail({
      from: `"Alumni klub FIT" <${from}>`,
      to: email,
      subject: "Dobrodošli u Alumni klub FIT — vaši pristupni podaci",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
          <h2 style="color: #294a70;">Dobrodošli u Alumni klub FIT!</h2>
          <p>Poštovani/a <strong>${first_name} ${last_name}</strong>,</p>
          <p>Vaš nalog je uspješno kreiran. Ovdje su vaši pristupni podaci:</p>
          <div style="background: #f5f7fa; border-left: 4px solid #ffab1f; padding: 16px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0 0 8px;"><strong>Korisničko ime:</strong> ${username}</p>
            <p style="margin: 0;"><strong>Šifra:</strong> ${plainPassword}</p>
          </div>
          <div style="background: #fff8e1; border-left: 4px solid #ff9500; padding: 12px 16px; margin: 16px 0; border-radius: 4px;">
            <p style="margin: 0; color: #b45309; font-size: 14px;">
              ⚠️ <strong>Preporučujemo</strong> da promijenite šifru odmah nakon prve prijave.<br>
              To možete uraditi u sekciji <em>Moj profil → Promjena šifre</em>.
            </p>
          </div>
          <p>Prijavite se na: <a href="${process.env.FRONTEND_URL || "http://localhost:5173"}/login" style="color: #294a70; font-weight: bold;">Alumni klub FIT</a></p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;">
          <p style="color: #aaa; font-size: 12px;">Alumni klub — Fakultet za informacione tehnologije, Univerzitet Mediteran</p>
        </div>
      `,
      text: `Dobrodošli u Alumni klub FIT!\n\nKorisničko ime: ${username}\nŠifra: ${plainPassword}\n\n⚠ Preporučujemo da promijenite šifru odmah nakon prve prijave (Moj profil → Promjena šifre).\n\nPrijavite se na: ${process.env.FRONTEND_URL || "http://localhost:5173"}/login`,
    });

    // Notifikacija adminu
    await mailTransporter.sendMail({
      from: `"Alumni klub FIT" <${from}>`,
      to: adminTo,
      subject: `Nova alumni prijava: ${first_name} ${last_name}`,
      html: `
        <p><strong>Nova prijava za Alumni klub</strong></p>
        <p>Ime: ${first_name} ${last_name}</p>
        <p>Email: ${email}</p>
        <p>Godina upisa: ${enrollment_year}</p>
        <p>Username: ${username}</p>
        ${message ? `<p>Poruka: ${message}</p>` : ""}
        <p>Nalog je automatski kreiran (ID: ${newUser.id}).</p>
      `,
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Enroll error:", error);
    return res.status(500).json({ error: "Došlo je do greške. Pokušajte ponovo." });
  }
};
