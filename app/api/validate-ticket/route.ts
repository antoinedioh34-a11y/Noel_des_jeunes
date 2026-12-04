import { neon } from '@neondatabase/serverless';
const sql = neon(process.env.DATABASE_URL!);

export async function POST(req: Request) {
  const { number } = await req.json();

  const tickets = await sql`
    SELECT * FROM "Ticket" WHERE "number" = ${number}
  `;

  if (tickets.length === 0) {
    return Response.json({ ok: false, message: 'Ticket introuvable ❌' });
  }

  const ticket = tickets[0];

  if (ticket.status === 'USED') {
    return Response.json({ 
      ok: false, 
      message: 'Déjà utilisé ! ⛔', 
      ticket 
    });
  }

  if (ticket.status !== 'VALID') {
    return Response.json({ 
      ok: false, 
      message: 'Ticket non valide : ' + ticket.status, 
      ticket 
    });
  }

  await sql`
    UPDATE "Ticket"
    SET status = 'USED', "usedAt" = NOW()
    WHERE "number" = ${number}
  `;

  return Response.json({ 
    ok: true, 
    message: `Bienvenue ${ticket.firstName} ${ticket.lastName} ✅`, 
    ticket 
  });
}