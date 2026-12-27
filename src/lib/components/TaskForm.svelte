<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { keepForm } from '$lib/keep-form';
	import { TASK_XP } from '$lib/learn/course';
	import { oneLine } from '$lib/one-line';
	import type { TaskView } from '$lib/server/content';

	let { task = null, action, oncancel, onsaved }: { task?: TaskView | null; action: string; oncancel: () => void; onsaved?: () => void } = $props();

	let busy = $state(false);
	let error = $state('');
	const areas = [
		{ value: 'decide', label: 'Decide' },
		{ value: 'create', label: 'Create' },
		{ value: 'do', label: 'Do' }
	] as const;
	const known = (key: 'brand' | 'channel') => [...new Set((page.data.tabs?.you.items ?? []).flatMap((item: { brand: string | null; channel: string | null }) => item[key] ?? []))];
</script>

<form
	class="task-form"
	method="POST"
	{action}
	onsubmit={() => { busy = true; error = ''; }}
	use:enhance={keepForm((end) => {
		busy = false;
		if (end === 'saved') onsaved?.();
		else if (end === 'offline') error = 'No connection. Your words are still here, so try again.';
		else if (end === 'refused') error = 'Not saved. Check the task has a name, then try again.';
	})}
>
	<label for="tf-text">Task</label>
	<textarea id="tf-text" class="field" name="text" rows="2" maxlength="20000" required {@attach (field) => field.focus()}>{task?.title ?? ''}</textarea>

	<label for="tf-meta">Detail <span>optional</span></label>
	<textarea id="tf-meta" class="field" name="meta" rows="2" maxlength="20000">{task?.meta ?? ''}</textarea>

	<label for="tf-steps">Steps <span>one per line</span></label>
	<textarea id="tf-steps" class="field" name="steps" rows={Math.max(3, (task?.guide?.steps?.length ?? 0) + 1)}>{(task?.guide?.steps ?? []).map((s) => oneLine(s.title)).join('\n')}</textarea>

	<fieldset>
		<legend>Kind</legend>
		<div class="kinds-pick">
			{#each areas as area (area.value)}
				<label><input type="radio" name="area" value={area.value} checked={(task?.edit?.area ?? 'do') === area.value} /><span>{area.label} <small>+{TASK_XP[area.value]} XP</small></span></label>
			{/each}
		</div>
	</fieldset>

	<div class="pair">
		<div><label for="tf-date">Day <span>optional</span></label><input id="tf-date" class="field" type="date" name="date" value={task?.edit?.date ?? ''} /></div>
		<div><label for="tf-brand">Brand <span>optional</span></label><input id="tf-brand" class="field" name="brand" maxlength="40" list="tf-brands" autocomplete="off" value={task?.edit?.brand ?? ''} /></div>
		<div><label for="tf-channel">Channel <span>optional</span></label><input id="tf-channel" class="field" name="channel" maxlength="40" list="tf-channels" autocomplete="off" value={task?.edit?.channel ?? ''} /></div>
	</div>
	<datalist id="tf-brands">{#each known('brand') as name (name)}<option value={name}></option>{/each}</datalist>
	<datalist id="tf-channels">{#each known('channel') as name (name)}<option value={name}></option>{/each}</datalist>

	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<div class="form-end">
		<button class="pill" disabled={busy}>{busy ? 'Saving' : task ? 'Save changes' : 'Add task'}</button>
		<button class="text-btn" type="button" onclick={oncancel}>Cancel</button>
	</div>
</form>

<style>
	.task-form { display: flex; flex-direction: column; margin-top: 16px; }
	label, legend { display: block; margin: 16px 0 8px; padding: 0; font-size: 14px; font-weight: 500; }
	label span, small { font-weight: 400; color: var(--muted); }
	legend { margin-top: 0; }
	textarea.field { min-height: 0; resize: none; background: var(--card); line-height: 1.4; field-sizing: content; }
	input.field { min-width: 0; background: var(--card); }
	/* iOS sizes a date field from its own content unless told otherwise. */
	input[type="date"] { appearance: none; -webkit-appearance: none; }
	fieldset { margin: 16px 0 0; padding: 0; border: 0; min-width: 0; }
	.kinds-pick { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
	.kinds-pick label { position: relative; margin: 0; }
	.kinds-pick input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
	.kinds-pick label > span { display: flex; flex-direction: column; justify-content: center; min-height: 56px; padding: 8px 12px; border: var(--hairline) solid var(--line); border-radius: 14px; background: var(--card); color: var(--ink); line-height: 1.3; }
	.kinds-pick small { font-size: 12px; }
	.kinds-pick input:checked + span { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
	.kinds-pick input:focus-visible + span { outline: 2px solid var(--ink); outline-offset: 2px; }
	.pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0 12px; }
	.pair > div { min-width: 0; }
	.form-end { display: flex; align-items: center; gap: 16px; margin-top: 24px; }
</style>
