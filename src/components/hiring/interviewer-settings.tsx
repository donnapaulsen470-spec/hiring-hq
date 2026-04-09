"use client";

import { useState } from "react";

type InterviewerItem = {
  id: string;
  slug: string;
  name: string;
  calendarEmail: string;
  roleLabel: string;
  stageScope: string;
  platformScope: "meta" | "google" | "both" | "amazon" | "quick_commerce";
  workStartHour: number;
  workEndHour: number;
  maxSlotsPerDay: number;
  daysAhead: number;
  leadHours: number;
  sortOrder: number;
  isActive: boolean;
};

export function InterviewerSettings({ interviewers }: { interviewers: InterviewerItem[] }) {
  const [busyId, setBusyId] = useState<string>("");
  const [error, setError] = useState("");

  async function submitCreate(form: HTMLFormElement) {
    const formData = new FormData(form);
    const response = await fetch("/api/interviewers", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(payload?.error || "Create failed");
    }
  }

  async function submitUpdate(id: string, form: HTMLFormElement) {
    const formData = new FormData(form);
    const response = await fetch(`/api/interviewers/${id}`, {
      method: "PATCH",
      body: formData,
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(payload?.error || "Update failed");
    }
  }

  async function toggle(id: string) {
    const response = await fetch(`/api/interviewers/${id}/toggle`, {
      method: "POST",
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(payload?.error || "Toggle failed");
    }
  }

  return (
    <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
      <h2 className="text-xl font-semibold text-[#0f172a]">Interviewer Management</h2>
      <p className="mt-1 text-sm text-slate-600">Configure interviewers, slots, and stage/platform routing without redeploy.</p>

      {error ? <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      <div className="mt-4 rounded-lg border border-[#e8f0fb] p-4">
        <h3 className="text-sm font-semibold text-slate-900">Add Interviewer</h3>
        <form
          className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busyId) return;
            setError("");
            setBusyId("create");
            try {
              await submitCreate(event.currentTarget);
              window.location.reload();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Create failed");
            } finally {
              setBusyId("");
            }
          }}
        >
          <input name="slug" required placeholder="slug" className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="name" required placeholder="Name" className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="calendarEmail" required type="email" placeholder="calendar email" className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="roleLabel" required placeholder="Role label" className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="stageScope" required defaultValue="zia_call" placeholder="zia_call,founder_call" className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <select name="platformScope" defaultValue="both" className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs">
            <option value="meta">Meta</option>
            <option value="google">Google</option>
            <option value="both">Both</option>
            <option value="amazon">Amazon</option>
            <option value="quick_commerce">Quick Commerce</option>
          </select>
          <input name="workStartHour" type="number" defaultValue={10} min={0} max={23} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="workEndHour" type="number" defaultValue={19} min={1} max={24} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="maxSlotsPerDay" type="number" defaultValue={2} min={1} max={12} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="daysAhead" type="number" defaultValue={3} min={1} max={14} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="leadHours" type="number" defaultValue={24} min={1} max={168} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <input name="sortOrder" type="number" defaultValue={100} min={0} max={999} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
          <button
            type="submit"
            className="h-9 rounded-md bg-[#004AAD] px-3 text-xs font-semibold text-white disabled:opacity-50"
            disabled={busyId === "create"}
          >
            {busyId === "create" ? "Saving..." : "Add Interviewer"}
          </button>
        </form>
      </div>

      <div className="mt-4 space-y-3">
        {interviewers.map((item) => (
          <div key={item.id} className="rounded-lg border border-[#e8f0fb] p-4">
            <form
              className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
              onSubmit={async (event) => {
                event.preventDefault();
                if (busyId) return;
                setError("");
                setBusyId(item.id);
                try {
                  await submitUpdate(item.id, event.currentTarget);
                  window.location.reload();
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Update failed");
                } finally {
                  setBusyId("");
                }
              }}
            >
              <input value={item.slug} readOnly className="h-9 rounded-md border border-[#e2e8f0] bg-slate-50 px-2 text-xs text-slate-600" />
              <input name="name" defaultValue={item.name} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <input name="calendarEmail" defaultValue={item.calendarEmail} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <input name="roleLabel" defaultValue={item.roleLabel} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <input name="stageScope" defaultValue={item.stageScope} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <select name="platformScope" defaultValue={item.platformScope} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs">
                <option value="meta">Meta</option>
                <option value="google">Google</option>
                <option value="both">Both</option>
              </select>
              <input name="workStartHour" type="number" defaultValue={item.workStartHour} min={0} max={23} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <input name="workEndHour" type="number" defaultValue={item.workEndHour} min={1} max={24} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <input name="maxSlotsPerDay" type="number" defaultValue={item.maxSlotsPerDay} min={1} max={12} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <input name="daysAhead" type="number" defaultValue={item.daysAhead} min={1} max={14} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <input name="leadHours" type="number" defaultValue={item.leadHours} min={1} max={168} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />
              <input name="sortOrder" type="number" defaultValue={item.sortOrder} min={0} max={999} className="h-9 rounded-md border border-[#c8d9f3] px-2 text-xs" />

              <div className="flex gap-2 lg:col-span-4">
                <button
                  type="submit"
                  className="h-9 rounded-md bg-[#004AAD] px-3 text-xs font-semibold text-white disabled:opacity-50"
                  disabled={busyId === item.id}
                >
                  {busyId === item.id ? "Saving..." : "Save"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (busyId) return;
                    setError("");
                    setBusyId(`toggle-${item.id}`);
                    try {
                      await toggle(item.id);
                      window.location.reload();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Toggle failed");
                    } finally {
                      setBusyId("");
                    }
                  }}
                  className="h-9 rounded-md border border-[#c8d9f3] px-3 text-xs font-semibold text-[#004AAD]"
                >
                  {item.isActive ? "Disable" : "Enable"}
                </button>
                <span className={`inline-flex h-9 items-center rounded-md px-3 text-xs font-semibold ${item.isActive ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600"}`}>
                  {item.isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </form>
          </div>
        ))}
      </div>
    </section>
  );
}
