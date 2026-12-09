import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { attachSessionCookie, hashPassword } from "@/lib/auth";
import { apiError } from "@/lib/billing";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();

    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const password = String(body.password || "");

    if (!name || !email || !password) {
      return apiError("Name, email, and password are required.", 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return apiError("Please enter a valid email address.", 400);
    }
    if (password.length < 6) {
      return apiError("Password must be at least 6 characters.", 400);
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return apiError("An account with this email already exists.", 409);
    }

    // First registered user becomes admin; subsequent self-signups default to manager
    const userCount = await User.countDocuments();
    const role = userCount === 0 ? "admin" : "manager";

    const passwordHash = await hashPassword(password);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
    });

    const res = NextResponse.json(
      {
        user: {
          userId: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      { status: 201 }
    );

    const isSecure =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:";

    return attachSessionCookie(
      res,
      {
        userId: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
      isSecure
    );
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return apiError("Failed to register user", 500);
  }
}
