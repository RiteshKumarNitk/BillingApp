import prisma from '@/lib/prisma';

// Staff login lookup (L2). User.email is unique but case-sensitive, and older accounts were stored
// exactly as typed ("Owner@Cafe.com"), so a login typed in a different case used to fail. Try the
// exact (trimmed) address first — the indexed path that matches nearly every login — then fall back
// to a case-insensitive match, accepted only when it identifies exactly one account so two rows
// that differ only by case can never be confused with each other.
export async function findStaffUserByEmail(rawEmail: string) {
  const email = rawEmail.trim();
  if (!email) return null;

  const exact = await prisma.user.findUnique({ where: { email } });
  if (exact) return exact;

  const matches = await prisma.user.findMany({
    where: { email: { equals: email, mode: 'insensitive' } },
    take: 2,
  });
  return matches.length === 1 ? matches[0] : null;
}
