type ApplicationFormProps = {
  roleId: string;
};

export function ApplicationForm({ roleId }: ApplicationFormProps) {
  return (
    <form action="/api/apply" method="post" encType="multipart/form-data" className="mt-6 grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="roleId" value={roleId} />

      <div>
        <label className="mb-1 block text-sm font-medium">First Name *</label>
        <input name="firstName" required className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Last Name *</label>
        <input name="lastName" required className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Email *</label>
        <input type="email" name="email" required className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Phone *</label>
        <input name="phone" required className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Current Location *</label>
        <input name="currentLocation" required className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Total Experience *</label>
        <input name="totalExperience" required placeholder="Example: 4 years" className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Relevant Experience</label>
        <input name="relevantExperience" className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Current CTC *</label>
        <input name="currentCtc" required placeholder="Example: 6.5L" className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">Expected CTC *</label>
        <input name="expectedCtc" required placeholder="Example: 9L" className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Notice Period</label>
        <input name="noticePeriod" className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium">LinkedIn URL</label>
        <input name="linkedinUrl" type="url" className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium">Source *</label>
        <select name="source" required className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm">
          <option value="linkedin">LinkedIn</option>
          <option value="referral">Referral</option>
          <option value="job_board">Job board</option>
          <option value="cold_outreach">Cold outreach</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div className="sm:col-span-2">
        <label className="mb-1 block text-sm font-medium">Referred By</label>
        <input name="referredBy" className="h-11 w-full rounded-md border border-[#c8d9f3] px-3 text-base sm:text-sm" />
      </div>

      <div className="sm:col-span-2">
        <label className="mb-1 block text-sm font-medium">Resume (PDF) *</label>
        <input
          type="file"
          name="resume"
          required
          accept=".pdf"
          className="block w-full rounded-md border border-[#c8d9f3] bg-white px-3 py-3 text-base sm:text-sm file:mr-3 file:rounded-md file:border-0 file:bg-[#E6EFF9] file:px-3 file:py-1 file:text-sm file:font-medium file:text-[#004AAD]"
        />
        <p className="mt-1 text-xs text-slate-500">Max file size: 20 MB.</p>
      </div>

      <div className="sm:col-span-2">
        <label className="mb-1 block text-sm font-medium">Cover Note</label>
        <textarea name="coverNote" rows={4} className="w-full rounded-md border border-[#c8d9f3] px-3 py-2 text-base sm:text-sm" />
      </div>

      <div className="sm:col-span-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="flex items-center gap-3 rounded-md border border-[#d7e5f8] bg-[#f8fbff] px-3 py-3 text-sm text-slate-700 sm:px-2 sm:py-2 sm:text-xs">
          <input type="checkbox" name="willingToRelocate" className="size-5 rounded border-[#c8d9f3] sm:size-4" />
          Willing to relocate
        </label>
        <label className="flex items-center gap-3 rounded-md border border-[#d7e5f8] bg-[#f8fbff] px-3 py-3 text-sm text-slate-700 sm:px-2 sm:py-2 sm:text-xs">
          <input type="checkbox" name="hasAgencyExperience" className="size-5 rounded border-[#c8d9f3] sm:size-4" />
          Agency experience
        </label>
        <label className="flex items-center gap-3 rounded-md border border-[#d7e5f8] bg-[#f8fbff] px-3 py-3 text-sm text-slate-700 sm:px-2 sm:py-2 sm:text-xs">
          <input type="checkbox" name="hasNicheExperience" className="size-5 rounded border-[#c8d9f3] sm:size-4" />
          D2C niche experience
        </label>
      </div>

      <div className="sm:col-span-2">
        <button type="submit" className="h-11 rounded-md bg-[#004AAD] px-6 text-sm font-semibold text-white">
          Submit Application
        </button>
      </div>
    </form>
  );
}
