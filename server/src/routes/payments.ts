import { Router, Request, Response } from "express";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// GET /api/payments/status/:orderNumber — Fetch Payment Status for Order
// Signed-in owner (or admin) only: order numbers are guessable and the reply includes the amount
// and the UPI transaction reference.
router.get("/status/:orderNumber", requireAuth, async (req: Request & { user?: any }, res: Response) => {
  try {
    const { orderNumber } = req.params;
    const order = await prisma.order.findFirst({
      where: { OR: [{ orderNumber }, { id: orderNumber }] },
      include: { payments: true },
    });

    if (!order || (order.userId !== req.user?.id && req.user?.role !== "ADMIN")) {
      return res.status(404).json({ error: "Order not found" });
    }

    const payment = order.payments[0];

    res.json({
      orderNumber: order.orderNumber,
      orderStatus: order.status,
      paymentMethod: payment?.paymentMethod || "UPI",
      paymentStatus: payment?.status || "PENDING",
      utr: payment?.transactionRef || null,
      amount: order.totalAmount,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to fetch payment status" });
  }
});

export default router;
