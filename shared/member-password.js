export const memberPasswordMinLength=15;
export const memberPasswordMaxLength=200;
export const memberPasswordRequirements='Use at least 15 characters with an uppercase letter, a lowercase letter, a number, and a symbol.';

export function validMemberPassword(password){
 return typeof password==='string'&&password.length>=memberPasswordMinLength&&password.length<=memberPasswordMaxLength&&
  password===password.trim()&&/\p{Lu}/u.test(password)&&/\p{Ll}/u.test(password)&&/\p{Nd}/u.test(password)&&/[\p{P}\p{S}]/u.test(password);
}
