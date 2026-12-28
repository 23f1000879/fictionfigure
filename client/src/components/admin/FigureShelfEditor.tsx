import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import Image from "@/framework/Image";
import { API_BASE } from "@/lib/api";
import { pickShelf } from "@/server/homePicks";
import type { FigureShelfConfig } from "@/types/cms";

const MAX_FIGURES = 12;
const label = "text-xs font-mono font-bold uppercase text-[#6B6B6B] block mb-1";
const input = "w-full text-xs p-2.5 border border-[#E5E5E2] focus:border-[#111111] outline-none";
const icon = "p-2 text-[#6B6B6B] hover:text-[#111111] disabled:opacity-20";

interface Product { id: string; name: string; price: number; images?: { url: string }[] }
interface Props { value: FigureShelfConfig; products: Product[]; onChange: (value: FigureShelfConfig) => void }

function Thumb({ product }: { product: Product }) {
  return <span className="relative w-11 h-11 shrink-0 bg-[#111111] overflow-hidden">{product.images?.[0]?.url && <Image src={product.images[0].url} alt="" fill sizes="44px" className="object-cover" />}</span>;
}

export function FigureShelfEditor({ value, products, onChange }: Props) {
  const [search, setSearch] = useState("");
  const [loadingCurrent, setLoadingCurrent] = useState(false);
  const [problem, setProblem] = useState("");
  const ids = value.selectedProductIds;
  const setIds = (selectedProductIds: string[]) => onChange({ ...value, selectedProductIds });
  const chosen = ids.map((id) => products.find((product) => product.id === id)).filter((product): product is Product => Boolean(product));
  const query = search.trim().toLowerCase();
  const matches = products.filter((product) => !ids.includes(product.id) && product.name.toLowerCase().includes(query));

  // Fills the list with the automatic line-up, so single figures can be removed or moved.
  const editCurrent = async () => {
    setLoadingCurrent(true);
    setProblem("");
    try {
      const res = await fetch(`${API_BASE}/products?limit=100`);
      const picked = pickShelf((await res.json()).products || [], [], MAX_FIGURES).map((product) => product.id);
      if (!picked.length) throw new Error();
      setIds(picked);
    } catch {
      setProblem("Could not load the current figures. Please try again.");
    } finally {
      setLoadingCurrent(false);
    }
  };

  const move = (id: string, by: number) => {
    // Work on the visible list, so products deleted since the last save don't leave gaps.
    const next = chosen.map((product) => product.id);
    const from = next.indexOf(id);
    [next[from], next[from + by]] = [next[from + by], next[from]];
    setIds(next);
  };

  return (
    <div className="border border-[#E5E5E2] p-4 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-[#111111]">Figure shelf (top of the homepage)</h4>
          <p className="text-xs text-[#6B6B6B] mt-1">The turning line-up of figures. Changes show on the store within about a minute of saving.</p>
        </div>
        <label className="flex items-center space-x-2 cursor-pointer shrink-0">
          <span className="text-xs font-bold">Show shelf</span>
          <input type="checkbox" checked={value.enabled} onChange={(event) => onChange({ ...value, enabled: event.currentTarget.checked })} className="w-4 h-4 accent-[#111111]" />
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="shelf-line-1" className={label}>Headline, first line</label>
          <input id="shelf-line-1" type="text" maxLength={24} value={value.titleLine1} onChange={(event) => onChange({ ...value, titleLine1: event.currentTarget.value })} className={input} />
        </div>
        <div>
          <label htmlFor="shelf-line-2" className={label}>Headline, second line</label>
          <input id="shelf-line-2" type="text" maxLength={24} value={value.titleLine2} onChange={(event) => onChange({ ...value, titleLine2: event.currentTarget.value })} className={input} />
        </div>
      </div>

      <div>
        <p className={label}>Figures on the shelf ({chosen.length ? `${chosen.length} of ${MAX_FIGURES}` : "automatic"})</p>
        <p className="text-xs text-[#6B6B6B] mb-3">
          {chosen.length ? "The first one is at the front when the page opens. Sold-out figures are hidden until they are back in stock." : "Nothing chosen, so the store picks in-stock figures from each category by itself. Add products below to choose your own."}
        </p>
        {!chosen.length && <div className="mb-4">
          <button type="button" onClick={editCurrent} disabled={loadingCurrent} className="px-4 py-2.5 border border-[#111111] text-xs font-bold disabled:opacity-50">{loadingCurrent ? "Loading..." : "Edit the figures showing now"}</button>
          {problem && <p role="alert" className="text-xs text-[#A83232] mt-2">{problem}</p>}
        </div>}
        {chosen.length > 0 && <ol className="border border-[#E5E5E2] divide-y divide-[#E5E5E2] mb-3">
          {chosen.map((product, index) => (
            <li key={product.id} className="flex items-center gap-3 p-2">
              <Thumb product={product} />
              <span className="flex-1 min-w-0 text-xs font-semibold truncate">{index + 1}. {product.name}</span>
              <button type="button" className={icon} disabled={index === 0} onClick={() => move(product.id, -1)} aria-label={`Move ${product.name} up`}><ArrowUp className="w-4 h-4" /></button>
              <button type="button" className={icon} disabled={index === chosen.length - 1} onClick={() => move(product.id, 1)} aria-label={`Move ${product.name} down`}><ArrowDown className="w-4 h-4" /></button>
              <button type="button" className={icon} onClick={() => setIds(ids.filter((id) => id !== product.id))} aria-label={`Remove ${product.name}`}><Trash2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ol>}
        {chosen.length > 0 && <button type="button" onClick={() => setIds([])} className="text-xs underline mb-4">Clear all and choose automatically</button>}

        {chosen.length >= MAX_FIGURES && <p className="text-xs text-[#6B6B6B]">The shelf is full. Remove a figure to add another.</p>}
        {chosen.length < MAX_FIGURES && <>
          <label htmlFor="shelf-search" className={label}>Add a product</label>
          <input id="shelf-search" type="search" placeholder="Search by name" value={search} onChange={(event) => setSearch(event.currentTarget.value)} className={input} />
          <ul className="border border-t-0 border-[#E5E5E2] divide-y divide-[#E5E5E2] max-h-80 overflow-y-auto">
            {matches.map((product) => (
              <li key={product.id}>
                <button type="button" onClick={() => setIds([...chosen.map((item) => item.id), product.id])} className="w-full flex items-center gap-3 p-2 text-left hover:bg-[#F7F7F5]">
                  <Thumb product={product} /><span className="flex-1 min-w-0 text-xs truncate">{product.name}</span><Plus className="w-4 h-4 mr-2" aria-hidden />
                </button>
              </li>
            ))}
            {!matches.length && <li className="p-3 text-xs text-[#6B6B6B]">{products.length ? "No matching products." : "The product list did not load. Reload the page."}</li>}
          </ul>
          <p className="text-xs text-[#6B6B6B] mt-2">Photos with a plain black background look best here.</p>
        </>}
      </div>
    </div>
  );
}
