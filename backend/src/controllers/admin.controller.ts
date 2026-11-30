import { Request, Response } from "express";
import { AdminService } from "../services/admin.service";
import { CreateUserInput, UpdateUserInput, UserFilters } from "../types/admin.types";
import { sendAdminCreatedUserEmail } from "../services/adminAccountEmail.service";

export class AdminController {
  // User Management
  static async getUsers(req: Request, res: Response) {
    try {
      const { role, enrollment_year, is_active, search } = req.query;
      const page = Math.max(parseInt(String(req.query.page)) || 1, 1);
      const limit = Math.min(Math.max(parseInt(String(req.query.limit)) || 10, 1), 100);

      const filters: UserFilters = {};
      if (role) filters.role = role as string;
      if (enrollment_year && Number.isInteger(parseInt(enrollment_year as string))) {
        filters.enrollment_year = parseInt(enrollment_year as string);
      }
      if (is_active !== undefined) filters.is_active = is_active === "true";
      if (search) filters.search = search as string;

      const result = await AdminService.getAllUsers(filters, page, limit);

      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Error fetching users" });
    }
  }

  static async getUser(req: Request, res: Response) {
    try {
      const userId = parseInt(req.params.id);
      if (!Number.isInteger(userId)) return res.status(400).json({ message: "Invalid id" });
      const user = await AdminService.getUserById(userId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Error fetching user" });
    }
  }

  // Create user and email credentials (without changing AdminService.createUser)
  static async createUser(req: Request, res: Response) {
    try {
      const userData: CreateUserInput = req.body;

      // validacija (lozinka se NE loguje)
      const email = String(userData?.email || "").trim().toLowerCase();
      const username = String(userData?.username || "").trim();
      const first_name = String(userData?.first_name || "").trim();
      const last_name = String(userData?.last_name || "").trim();
      const password = String(userData?.password || "");
      const year = Number(userData?.enrollment_year);

      if (!email || !username || !first_name || !last_name || !password) {
        return res.status(400).json({ message: "Sva obavezna polja moraju biti popunjena" });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: "Neispravan email" });
      }
      if (!/^[A-Za-z0-9._-]{3,50}$/.test(username)) {
        return res.status(400).json({ message: "Username: 3-50 karaktera (slova, brojevi, . _ -)" });
      }
      if (password.length < 6 || password.length > 72) {
        return res.status(400).json({ message: "Šifra mora imati između 6 i 72 karaktera" });
      }
      if (!Number.isInteger(year) || year < 1990 || year > new Date().getFullYear() + 8) {
        return res.status(400).json({ message: "Neispravna godina" });
      }
      if (userData.role && !["user", "admin"].includes(userData.role)) {
        return res.status(400).json({ message: "Neispravna uloga" });
      }

      const clean: CreateUserInput = {
        ...userData,
        email,
        username,
        first_name,
        last_name,
        password,
        enrollment_year: year,
      };

      // 1) Kreiraj korisnika
      const newUser = await AdminService.createUser(clean);

      // 2) Mejl sa kredencijalima; ne blokira kreiranje ako padne
      try {
        await sendAdminCreatedUserEmail({
          to: email,
          username,
          password,
          firstName: first_name,
          lastName: last_name,
        });
      } catch (mailErr) {
        console.error("Failed to send credentials email:", mailErr);
      }

      return res.status(201).json(newUser);
    } catch (error: any) {
      if (error?.code === "P2002") {
        return res.status(409).json({ message: "Korisnik sa ovim username-om ili emailom već postoji" });
      }
      console.error("Error creating user:", error);
      res.status(500).json({ message: "Error creating user" });
    }
  }

  static async updateUser(req: Request, res: Response) {
    try {
      const userId = parseInt(req.params.id);
      if (!Number.isInteger(userId)) return res.status(400).json({ message: "Invalid id" });

      // whitelist polja (sprječava mass assignment: password_hash, id, ...)
      const allowed = ["first_name", "last_name", "email", "role", "occupation", "profile_picture", "is_active"] as const;
      const userData: UpdateUserInput = {};
      for (const k of allowed) {
        if ((req.body as any)?.[k] !== undefined) (userData as any)[k] = (req.body as any)[k];
      }
      if (userData.role && !["user", "admin"].includes(userData.role)) {
        return res.status(400).json({ message: "Neispravna uloga" });
      }
      if (userId === req.user!.id && (userData.role === "user" || userData.is_active === false)) {
        return res.status(400).json({ message: "Ne možete ukloniti admin pristup sami sebi" });
      }
      if (Object.keys(userData).length === 0) {
        return res.status(400).json({ message: "Nema polja za izmjenu" });
      }

      const updatedUser = await AdminService.updateUser(userId, userData);
      res.json(updatedUser);
    } catch (error: any) {
      if (error?.code === "P2002") return res.status(409).json({ message: "Email već postoji" });
      if (error?.code === "P2025") return res.status(404).json({ message: "User not found" });
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Error updating user" });
    }
  }

  static async deleteUser(req: Request, res: Response) {
    try {
      const userId = parseInt(req.params.id);
      if (!Number.isInteger(userId)) return res.status(400).json({ message: "Invalid id" });
      if (userId === req.user!.id) {
        return res.status(400).json({ message: "Ne možete obrisati vlastiti nalog" });
      }
      await AdminService.deleteUser(userId);

      res.json({ message: "User deleted successfully" });
    } catch (error: any) {
      if (error?.code === "P2025") return res.status(404).json({ message: "User not found" });
      if (error?.code === "P2003") {
        return res.status(409).json({ message: "Korisnik ima povezane podatke; deaktivirajte ga umjesto brisanja" });
      }
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Error deleting user" });
    }
  }

  static async deactivateUser(req: Request, res: Response) {
    try {
      const userId = parseInt(req.params.id);
      if (!Number.isInteger(userId)) return res.status(400).json({ message: "Invalid id" });
      if (userId === req.user!.id) {
        return res.status(400).json({ message: "Ne možete deaktivirati vlastiti nalog" });
      }
      await AdminService.deactivateUser(userId);

      res.json({ message: "User deactivated successfully" });
    } catch (error) {
      res.status(500).json({ message: "Error deactivating user" });
    }
  }

  static async activateUser(req: Request, res: Response) {
    try {
      const userId = parseInt(req.params.id);
      if (!Number.isInteger(userId)) return res.status(400).json({ message: "Invalid id" });
      await AdminService.activateUser(userId);

      res.json({ message: "User activated successfully" });
    } catch (error) {
      res.status(500).json({ message: "Error activating user" });
    }
  }

  // Content Management
  static async getPosts(req: Request, res: Response) {
    try {
      const page = Math.max(parseInt(String(req.query.page)) || 1, 1);
      const limit = Math.min(Math.max(parseInt(String(req.query.limit)) || 10, 1), 100);
      const result = await AdminService.getAllPosts(page, limit);

      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Error fetching posts" });
    }
  }

  static async deletePost(req: Request, res: Response) {
    try {
      const postId = parseInt(req.params.id);
      if (!Number.isInteger(postId)) return res.status(400).json({ message: "Invalid id" });
      await AdminService.deletePost(postId);

      res.json({ message: "Post deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Error deleting post" });
    }
  }

  static async getEvents(req: Request, res: Response) {
    try {
      const page = Math.max(parseInt(String(req.query.page)) || 1, 1);
      const limit = Math.min(Math.max(parseInt(String(req.query.limit)) || 10, 1), 100);
      const result = await AdminService.getAllEvents(page, limit);

      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Error fetching events" });
    }
  }

  // Analytics
  static async getStats(req: Request, res: Response) {
    try {
      const stats = await AdminService.getPlatformStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Error fetching stats" });
    }
  }
}
