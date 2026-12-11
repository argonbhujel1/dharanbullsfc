import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
const prisma=new PrismaClient();
const name=process.env.ADMIN_NAME||"Club Administrator";
const email=(process.env.ADMIN_EMAIL||"admin@dharanbulls").trim().toLowerCase();
const password=process.env.ADMIN_PASSWORD;
if(!email||!password||password.length<12){console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) in server environment.");process.exit(1)}
try{const passwordHash=await bcrypt.hash(password,12);const admin=await prisma.adminUser.upsert({where:{email},update:{name,passwordHash,role:"SUPER_ADMIN",active:true},create:{name,email,passwordHash,role:"SUPER_ADMIN",active:true}});console.log("Admin account ready:",admin.email)}catch(e){console.error(e);process.exitCode=1}finally{await prisma.$disconnect()}
