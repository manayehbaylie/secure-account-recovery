import crypto from "crypto";
import bcrypt from "bcryptjs";

export const generateOtp = () => crypto.randomInt(100000, 1000000).toString();
export const hashOtp = (otp) => bcrypt.hash(otp, 10);
export const compareOtp = (otp, hash) => bcrypt.compare(otp, hash);