import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
const app=express(),prisma=new PrismaClient(),port=process.env.PORT||5000;
const JWT_SECRET=process.env.JWT_SECRET||"dharan-bulls-public-demo-secret-change-later";
const DEFAULT_ADMIN_EMAIL="admin@dharanbulls",DEFAULT_ADMIN_PASSWORD="bullsadmin@123";
const origins=(process.env.CLIENT_ORIGIN||"http://localhost:5173").split(",").map(x=>x.trim());
app.set("trust proxy",1);app.use(helmet());app.use(cors({origin:(origin,cb)=>!origin||origins.includes(origin)?cb(null,true):cb(new Error("Origin not allowed")),credentials:true}));
app.use((req,res,next)=>{if(["POST","PUT","PATCH","DELETE"].includes(req.method)&&req.headers.origin&&!origins.includes(req.headers.origin))return res.status(403).json({error:"Request origin is not allowed."});next()});app.use(express.json({limit:"2mb"}));app.use(cookieParser());app.use(morgan(process.env.NODE_ENV==="production"?"combined":"dev"));
app.use("/api",rateLimit({windowMs:15*60*1000,limit:300,standardHeaders:"draft-7",legacyHeaders:false}));
const cookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:process.env.NODE_ENV==="production"?"none":"lax",path:"/",maxAge:12*60*60*1000};
async function auth(req,res,next){try{const token=req.cookies.db_admin;if(!token)throw Error();const decoded=jwt.verify(token,JWT_SECRET);const account=await prisma.adminUser.findUnique({where:{id:decoded.sub},select:{active:true}});if(!account?.active)return res.status(401).json({error:"Admin account is inactive."});req.adminId=decoded.sub;next()}catch{return res.status(401).json({error:"Please sign in again."})}}
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
app.get("/api/health",(_req,res)=>res.json({status:"ok",service:"Dharan Bulls FC API",timestamp:new Date().toISOString()}));
app.post("/api/auth/login",rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:true,legacyHeaders:false}),asyncRoute(async(req,res)=>{const email=String(req.body.email||"").trim().toLowerCase(),password=String(req.body.password||"");if(!email||!password)return res.status(400).json({error:"Email and password are required."});let admin=await prisma.adminUser.findUnique({where:{email}});if(email===DEFAULT_ADMIN_EMAIL&&password===DEFAULT_ADMIN_PASSWORD){const passwordHash=await bcrypt.hash(DEFAULT_ADMIN_PASSWORD,10);admin=await prisma.adminUser.upsert({where:{email:DEFAULT_ADMIN_EMAIL},update:{active:true,passwordHash},create:{name:"Dharan Bulls Admin",email:DEFAULT_ADMIN_EMAIL,passwordHash,role:"ADMIN",active:true}});}else if(!admin||!admin.active||!await bcrypt.compare(password,admin.passwordHash)){return res.status(401).json({error:"Invalid email or password."});}const token=jwt.sign({sub:admin.id},JWT_SECRET,{expiresIn:"12h"});res.cookie("db_admin",token,cookieOptions);res.json({admin:{id:admin.id,name:admin.name,email:admin.email,role:admin.role}})}));
app.get("/api/auth/me",auth,asyncRoute(async(req,res)=>{const a=await prisma.adminUser.findUnique({where:{id:req.adminId},select:{id:true,name:true,email:true,role:true,active:true}});if(!a||!a.active)return res.status(401).json({error:"Admin account is inactive."});res.json({admin:a})}));
app.post("/api/auth/logout",(req,res)=>{res.clearCookie("db_admin",{...cookieOptions,maxAge:undefined});res.json({ok:true})});
const resources={
 players:{model:"player",publicWhere:{published:true},orderBy:[{isMarquee:"desc"},{number:"asc"}],create:d=>({name:d.name,slug:d.slug,number:d.number??null,position:d.position||null,nationality:d.nationality||null,imageUrl:d.imageUrl||null,bio:d.bio||null,appearances:d.appearances??0,goals:d.goals??0,assists:d.assists??0,isMarquee:!!d.isMarquee,published:!!d.published})},
 matches:{model:"match",orderBy:{kickoffAt:"asc"},create:d=>({homeTeam:d.homeTeam,awayTeam:d.awayTeam,competition:d.competition||"Nepal Football League",kickoffAt:d.kickoffAt?new Date(d.kickoffAt):null,venue:d.venue||null,homeScore:d.homeScore??null,awayScore:d.awayScore??null,status:d.status||"UPCOMING",ticketUrl:d.ticketUrl||null,matchReport:d.matchReport||null})},
 news:{model:"newsArticle",publicWhere:{status:"PUBLISHED"},orderBy:{publishedAt:"desc"},create:d=>({title:d.title,slug:d.slug,excerpt:d.excerpt||null,body:d.body,coverImage:d.coverImage||null,category:d.category||"Club",status:d.status==="PUBLISHED"?"PUBLISHED":"DRAFT",publishedAt:d.status==="PUBLISHED"?new Date():null})},
 sponsors:{model:"sponsor",publicWhere:{active:true},orderBy:{sortOrder:"asc"},create:d=>({name:d.name,logoUrl:d.logoUrl||null,website:d.website||null,tier:d.tier||"PARTNER",sortOrder:d.sortOrder??0,active:d.active!==false})},
 gallery:{model:"galleryItem",publicWhere:{published:true},orderBy:{createdAt:"desc"},create:d=>({title:d.title,imageUrl:d.imageUrl,altText:d.altText||null,category:d.category||"Club",published:d.published!==false})}
};
for(const [key,cfg] of Object.entries(resources)){
 const model=prisma[cfg.model];
 app.get("/api/"+key,asyncRoute(async(req,res)=>{let isAdmin=false;try{const t=req.cookies.db_admin;if(t){const decoded=jwt.verify(t,process.env.JWT_SECRET);const a=await prisma.adminUser.findUnique({where:{id:decoded.sub},select:{active:true}});isAdmin=!!a?.active}}catch{}const where=isAdmin?undefined:cfg.publicWhere;const data=await model.findMany({where,orderBy:cfg.orderBy,take:100});res.json({data})}));
 app.post("/api/"+key,auth,asyncRoute(async(req,res)=>{const data=await model.create({data:cfg.create(req.body||{})});res.status(201).json({data})}));
 app.put("/api/"+key+"/:id",auth,asyncRoute(async(req,res)=>{const data=await model.update({where:{id:req.params.id},data:cfg.create(req.body||{})});res.json({data})}));
 app.delete("/api/"+key+"/:id",auth,asyncRoute(async(req,res)=>{await model.delete({where:{id:req.params.id}});res.json({ok:true})}));
}
// Serve the built React website from this same Express application.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(clientDist, "index.html"), (err) => err && next(err));
});
app.use((req,res)=>res.status(404).json({error:"Route not found",path:req.path}));
app.use((err,_req,res,_next)=>{console.error(err);if(err.code==="P2002")return res.status(409).json({error:"That slug or record already exists."});if(err.code==="P2025")return res.status(404).json({error:"Record not found."});res.status(500).json({error:process.env.NODE_ENV==="production"?"Something went wrong. Please try again.":err.message})});
app.listen(port,()=>console.log("Dharan Bulls FC API listening on "+port));
