import { lazyComponent } from "@/framework/lazyComponent";
import { useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import { OverlayLoading } from "@/components/ui/OverlayLoading";

const Panel = lazyComponent(() => import("./CartDrawerPanel").then(module => module.CartDrawerPanel), () => <OverlayLoading kind="cart" />);

export function CartDrawer() {
  const { isCartOpen } = useCart();
  const [opened, setOpened] = useState(false);
  useEffect(() => { if (isCartOpen) setOpened(true); }, [isCartOpen]);
  return isCartOpen || opened ? <Panel /> : null;
}
