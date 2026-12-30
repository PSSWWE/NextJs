"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import Recipient360View from "@/components/recipients/Recipient360View";
import type { Recipient360Data } from "@/components/recipients/recipient360Types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const PartyForm = dynamic(
  () => import("@/components/dashboard/crm/PartyFormPage").then((m) => m.PartyForm),
  { ssr: false, loading: () => <div className="h-64 rounded-lg bg-slate-100/80 dark:bg-zinc-800/50 animate-pulse" /> }
);

export default function Recipient360Page() {
  const params = useParams();
  const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const recipientId = parseInt(String(rawId || ""), 10);
  const [editing, setEditing] = useState<Recipient360Data["recipient"] | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  if (Number.isNaN(recipientId) || recipientId <= 0) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Invalid recipient ID.</div>;
  }

  return (
    <>
      <Recipient360View
        key={`${recipientId}-${refreshNonce}`}
        recipientId={recipientId}
        mode="page"
        onEditRecipient={setEditing}
      />
      {editing && (
        <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
          <DialogContent size="4xl" className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold">Edit Recipient Profile</DialogTitle>
            </DialogHeader>
            <PartyForm
              key={`r360-edit-${editing.id}`}
              entity="recipient"
              mode="edit"
              entityId={editing.id}
              initialData={editing}
              compact
              requirePersonAndCountry={false}
              submitLabel="Save Changes"
              onCancel={() => setEditing(null)}
              onSuccess={() => {
                setEditing(null);
                setRefreshNonce((n) => n + 1);
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
