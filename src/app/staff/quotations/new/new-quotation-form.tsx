"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { createQuotationAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ItemRow {
  key: number;
  productType: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

let nextKey = 1;
function emptyRow(): ItemRow {
  return { key: nextKey++, productType: "", description: "", quantity: "1", unitPrice: "0" };
}

export function NewQuotationForm({ customers }: { customers: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(createQuotationAction, undefined);
  const [customerId, setCustomerId] = useState("");
  const [rows, setRows] = useState<ItemRow[]>([emptyRow()]);

  const total = rows.reduce((sum, r) => sum + (Number(r.quantity) || 0) * (Number(r.unitPrice) || 0), 0);

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="customerId" value={customerId} />

      <div className="space-y-2">
        <Label>Customer</Label>
        <Select value={customerId} onValueChange={setCustomerId}>
          <SelectTrigger>
            <SelectValue placeholder="Select a customer" />
          </SelectTrigger>
          <SelectContent>
            {customers.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="grid grid-cols-[1fr_1fr_80px_100px_36px] gap-2 text-xs font-medium text-muted-foreground">
            <span>Product type</span>
            <span>Description</span>
            <span>Qty</span>
            <span>Unit price</span>
            <span />
          </div>
          {rows.map((row, i) => (
            <div key={row.key} className="grid grid-cols-[1fr_1fr_80px_100px_36px] gap-2">
              <Input
                name="productType"
                required
                placeholder="Jersey"
                value={row.productType}
                onChange={(e) =>
                  setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, productType: e.target.value } : r)))
                }
              />
              <Input
                name="description"
                required
                placeholder="Full sublimation jersey set"
                value={row.description}
                onChange={(e) =>
                  setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, description: e.target.value } : r)))
                }
              />
              <Input
                name="quantity"
                type="number"
                min={1}
                required
                value={row.quantity}
                onChange={(e) =>
                  setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, quantity: e.target.value } : r)))
                }
              />
              <Input
                name="unitPrice"
                type="number"
                min={0}
                step="0.01"
                required
                value={row.unitPrice}
                onChange={(e) =>
                  setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, unitPrice: e.target.value } : r)))
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={rows.length === 1}
                onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setRows((rs) => [...rs, emptyRow()])}>
            <Plus /> Add item
          </Button>
          <div className="flex justify-end pt-2 text-sm font-medium">Total: ₱{total.toLocaleString()}</div>
        </CardContent>
      </Card>

      {state?.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={pending || !customerId}>
        {pending ? "Creating..." : "Create quotation"}
      </Button>
    </form>
  );
}
