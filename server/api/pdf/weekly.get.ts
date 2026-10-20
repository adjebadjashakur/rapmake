import { createError, defineEventHandler, getQuery, setHeader } from "h3";
import { generateWeeklyPdfBuffer } from "#services";

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const from = query.from as string | undefined;
  const to = query.to as string | undefined;
  const weekNo = query.weekNo ? Number(query.weekNo) : undefined;

  if (!from || !to) {
    throw createError({
      statusCode: 400,
      statusMessage: "Les paramètres from et to sont obligatoires",
    });
  }

  const buffer = await generateWeeklyPdfBuffer(from, to, weekNo);

  setHeader(event, "Content-Type", "application/pdf");
  setHeader(
    event,
    "Content-Disposition",
    `attachment; filename="rapport-hebdo-${from}.pdf"`,
  );
  setHeader(event, "Content-Length", String(buffer.length));

  return buffer;
});
