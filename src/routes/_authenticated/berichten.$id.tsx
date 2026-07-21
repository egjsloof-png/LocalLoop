import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuthNavButton } from "@/components/auth-nav-button";
import { IconLoop } from "@/components/icons";
import { ReviewForm } from "@/components/reviews";
import { ReportButton, ReportDialog } from "@/components/report-dialog";
import { useSession } from "@/hooks/use-session";


export const Route = createFileRoute("/_authenticated/berichten/$id")({
  component: ThreadPage,
  head: () => ({ meta: [{ title: "Gesprek — LocalLoop" }] }),
});

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

type Conv = {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  listing: { id: string; title: string; images: string[] } | null;
  buyer: { display_name: string; avatar_url: string | null } | null;
  seller: { display_name: string; avatar_url: string | null } | null;
};

function ThreadPage() {
  const { id } = Route.useParams();
  const { user } = useSession();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const bottomRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const presenceRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);

  const { data: conv } = useQuery({

    queryKey: ["conversation", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select(
          "id,listing_id,buyer_id,seller_id," +
            "listing:listings(id,title,images)," +
            "buyer:profiles!conversations_buyer_id_fkey(display_name,avatar_url)," +
            "seller:profiles!conversations_seller_id_fkey(display_name,avatar_url)"
        )
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Gesprek niet gevonden");
      return data as unknown as Conv;
    },
  });

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id,conversation_id,sender_id,body,created_at,read_at")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as Message[];
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel("thread-" + id)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          qc.setQueryData<Message[]>(["messages", id], (prev = []) => {
            const m = payload.new as Message;
            if (prev.some((x) => x.id === m.id)) return prev;
            return [...prev, m];
          });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [id, qc]);

  // Presence + typing broadcast on a per-conversation channel
  useEffect(() => {
    if (!user?.id) return;
    const ch = supabase.channel("presence-" + id, {
      config: { presence: { key: user.id } },
    });
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState() as Record<string, unknown>;
      const others = Object.keys(state).filter((k) => k !== user.id);
      setPeerOnline(others.length > 0);
    });
    ch.on("broadcast", { event: "typing" }, (payload) => {
      const from = (payload.payload as { user_id?: string })?.user_id;
      if (!from || from === user.id) return;
      setPeerTyping(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => setPeerTyping(false), 3500);
    });
    ch.on("broadcast", { event: "stop-typing" }, (payload) => {
      const from = (payload.payload as { user_id?: string })?.user_id;
      if (!from || from === user.id) return;
      setPeerTyping(false);
    });
    ch.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await ch.track({ online_at: new Date().toISOString() });
      }
    });
    presenceRef.current = ch;

    // Best-effort cleanup on tab close / navigation away / hide
    const handleLeave = () => {
      try {
        ch.untrack();
      } catch {
        /* noop */
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        handleLeave();
      } else if (document.visibilityState === "visible") {
        // Re-announce presence when tab regains focus
        ch.track({ online_at: new Date().toISOString() }).catch(() => {});
      }
    };
    const handleOffline = () => {
      setPeerOnline(false);
      setPeerTyping(false);
      handleLeave();
    };
    const handleOnline = () => {
      ch.track({ online_at: new Date().toISOString() }).catch(() => {});
    };
    window.addEventListener("pagehide", handleLeave);
    window.addEventListener("beforeunload", handleLeave);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      window.removeEventListener("pagehide", handleLeave);
      window.removeEventListener("beforeunload", handleLeave);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
      handleLeave();
      supabase.removeChannel(ch);
      presenceRef.current = null;
      setPeerOnline(false);
      setPeerTyping(false);
    };

  }, [id, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, peerTyping]);


  // Mark incoming messages as read
  useEffect(() => {
    if (!user?.id) return;
    const unread = messages.filter(
      (m) => m.sender_id !== user.id && !m.read_at
    );
    if (unread.length === 0) return;
    supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .in(
        "id",
        unread.map((m) => m.id)
      )
      .then(() => {});
  }, [messages, user?.id]);

  const other = conv
    ? conv.buyer_id === user?.id
      ? conv.seller
      : conv.buyer
    : null;
  const otherId = conv
    ? conv.buyer_id === user?.id
      ? conv.seller_id
      : conv.buyer_id
    : null;

  function broadcastTyping() {
    if (!user?.id || !presenceRef.current) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1500) return;
    lastTypingSentRef.current = now;
    presenceRef.current.send({
      type: "broadcast",
      event: "typing",
      payload: { user_id: user.id },
    });
  }

  function broadcastStopTyping() {
    if (!user?.id || !presenceRef.current) return;
    lastTypingSentRef.current = 0;
    presenceRef.current.send({
      type: "broadcast",
      event: "stop-typing",
      payload: { user_id: user.id },
    });
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !user?.id || sending) return;
    setSending(true);
    const { error } = await supabase.from("messages").insert({
      conversation_id: id,
      sender_id: user.id,
      body,
    });
    setSending(false);
    if (error) {
      alert("Kon niet versturen: " + error.message);
      return;
    }
    setText("");
    broadcastStopTyping();
  }


  return (
    <div className="flex h-screen flex-col bg-paper-grain">
      <nav className="border-b border-border bg-paper-cream/85 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3">
          <Link to="/" className="inline-flex items-center gap-2 font-serif text-lg">
            <IconLoop size={22} className="text-primary" />
            LocalLoop
          </Link>
          <AuthNavButton />
        </div>
      </nav>

      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-5 py-3">
          <button
            type="button"
            onClick={() => navigate({ to: "/berichten" })}
            className="rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground hover:border-primary/40"
          >
            ← Berichten
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 truncate text-sm font-medium">
              <span className="truncate">{other?.display_name ?? "Buur"}</span>
              {peerOnline ? (
                <span
                  className="inline-block h-2 w-2 flex-none rounded-full bg-meadow-green"
                  title="Online"
                  aria-label="Online"
                />
              ) : null}
            </div>

            {conv?.listing ? (
              <Link
                to="/advertentie/$id"
                params={{ id: conv.listing.id }}
                className="truncate text-xs text-primary hover:underline"
              >
                {conv.listing.title}
              </Link>
            ) : null}
          </div>
          {conv?.listing?.images?.[0] ? (
            <Link
              to="/advertentie/$id"
              params={{ id: conv.listing.id }}
              className="h-10 w-10 overflow-hidden rounded-lg bg-muted"
            >
              <img
                src={conv.listing.images[0]}
                alt=""
                className="h-full w-full object-cover"
              />
            </Link>
          ) : null}
          {otherId ? <ReportButton onClick={() => setReportOpen(true)} /> : null}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-5 py-6">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-sm rounded-2xl border border-dashed border-border bg-card/60 p-5 text-center text-sm text-muted-foreground">
              Nog geen berichten. Stel een vriendelijke openingsvraag — bijv.
              "Hoi! Is dit nog beschikbaar?"
            </div>
          ) : null}
          {messages.map((m) => {
            const mine = m.sender_id === user?.id;
            return (
              <div
                key={m.id}
                className={`flex ${mine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm shadow-soft ${
                    mine
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground"
                  }`}
                >
                  <div className="whitespace-pre-wrap break-words">
                    {m.body}
                  </div>
                  <div
                    className={`mt-1 text-[10px] ${
                      mine ? "text-primary-foreground/70" : "text-muted-foreground"
                    }`}
                  >
                    {new Date(m.created_at).toLocaleTimeString("nl-NL", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>
            );
          })}
          {peerTyping ? (
            <div className="flex justify-start">
              <div className="flex items-center gap-1 rounded-2xl bg-card px-3 py-2 shadow-soft">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60" />
              </div>
            </div>
          ) : null}
          <div ref={bottomRef} />


          {conv && other && user ? (
            <div className="mt-6">
              <ReviewForm
                conversationId={conv.id}
                listingId={conv.listing_id}
                revieweeId={
                  conv.buyer_id === user.id ? conv.seller_id : conv.buyer_id
                }
                revieweeName={other.display_name ?? "Buur"}
                otherHasReplied={messages.some(
                  (m) => m.sender_id !== user.id
                )}
              />
            </div>
          ) : null}
        </div>
      </main>


      <form
        onSubmit={handleSend}
        className="border-t border-border bg-card"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2 px-5 py-3">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (e.target.value.trim()) broadcastTyping();
              else broadcastStopTyping();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend(e as unknown as React.FormEvent);
              }
            }}

            rows={1}
            maxLength={2000}
            placeholder="Schrijf een bericht…"
            className="max-h-40 min-h-[42px] flex-1 resize-none rounded-2xl border border-border bg-background px-4 py-2.5 text-sm focus:border-primary/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-50"
          >
            Stuur
          </button>
        </div>
      </form>

      {reportOpen && otherId ? (
        <ReportDialog
          targetType="user"
          reportedUserId={otherId}
          targetLabel={`Gebruiker: ${other?.display_name ?? "Buur"}`}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </div>
  );
}
