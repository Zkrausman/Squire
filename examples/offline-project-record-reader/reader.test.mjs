// Synthetic checks for this fictional local example only, not a browser test.
// No user-selected files, real records or artifact copies are read here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const sampleBytes = readFileSync(new URL('./sample-records.json', import.meta.url));
const sample = JSON.parse(sampleBytes);
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length, 1);
const inlineScript = scripts[0][1];

// Minimal inert DOM double for the exact trusted example script. It models
// selected files, text, child replacement and input/change/click callbacks, not layout,
// browser parsing, event scheduling, accessibility or real file selection.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.text = '';
    this.hidden = ['review-counts', 'availability-counts'].includes(tag);
    this.className = '';
    this.files = [];
    this.change = null;
    this.input = null;
    this.click = null;
    this.value = ['availability-filter', 'review-filter'].includes(tag) ? 'all' :
      tag === 'sort-order' ? 'original' : '';
    this.disabled = ['record-filter', 'availability-filter', 'review-filter', 'sort-order', 'restore-view'].includes(tag);
  }
  set textContent(value) {
    this.text = String(value);
    this.children = [];
  }
  get textContent() {
    return this.text + this.children.map(child => child.textContent).join('');
  }
  append(...nodes) {
    for (const node of nodes) {
      this.children.push(...(node.tag === 'fragment' ? node.children : [node]));
    }
  }
  replaceChildren(...nodes) {
    this.text = '';
    this.children = [];
    this.append(...nodes);
  }
  addEventListener(name, handler) {
    assert(['change', 'input', 'click'].includes(name));
    assert.equal(this[name], null);
    this[name] = handler;
  }
}

const asSelectedFile = content => {
  const bytes = Buffer.from(content);
  return {
    size: bytes.length,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
};
const changedSample = edit => {
  const data = structuredClone(sample);
  edit(data);
  return JSON.stringify(data);
};

const reviewStates = ['accepted', 'revision_requested', 'rejected', 'pending', 'unknown'];
const availabilityStates = ['available', 'unavailable', 'unknown'];
function reader() {
  const countIds = [...reviewStates.flatMap(state => ['review-all-' + state, 'review-visible-' + state]),
    ...availabilityStates.flatMap(state => ['availability-all-' + state, 'availability-visible-' + state])];
  const refs = new Map(['record-file', 'record-filter', 'availability-filter', 'review-filter', 'sort-order',
    'restore-view', 'status', 'project-label', 'records', 'review-counts', 'review-counts-note',
    'availability-counts', 'availability-counts-note', ...countIds]
    .map(id => [id, new Element(id)]));
  // Model the static text of the initial selection status and summary note.
  refs.get('status').textContent = 'No example selected.';
  refs.get('review-counts-note').textContent = 'No fictional example displayed. Review counts are unavailable.';
  refs.get('availability-counts-note').textContent = 'No fictional example displayed. Reported copy counts are unavailable.';
  const createdTags = [];
  const document = {
    getElementById(id) {
      assert(refs.has(id));
      return refs.get(id);
    },
    createElement(tag) {
      assert(['article', 'div', 'h3', 'p', 'dl', 'dt', 'dd'].includes(tag));
      createdTags.push(tag);
      return new Element(tag);
    },
    createDocumentFragment() { return new Element('fragment'); },
  };
  runInNewContext(inlineScript, {document, TextDecoder}, {timeout: 1000});
  const input = refs.get('record-file');
  const filter = refs.get('record-filter');
  const availabilityFilter = refs.get('availability-filter');
  const reviewFilter = refs.get('review-filter');
  const sortOrder = refs.get('sort-order');
  const restoreView = refs.get('restore-view');
  return {
    availabilityCountsTable: refs.get('availability-counts'),
    availabilityCountsNote: refs.get('availability-counts-note'),
    availabilityCountCells: availabilityStates.map(state => ({
      all: refs.get('availability-all-' + state),
      visible: refs.get('availability-visible-' + state),
    })),
    reviewCountsTable: refs.get('review-counts'),
    reviewCountsNote: refs.get('review-counts-note'),
    reviewCountCells: reviewStates.map(state => ({
      all: refs.get('review-all-' + state),
      visible: refs.get('review-visible-' + state),
    })),
    reviewFilter,
    sortOrder,
    restoreView,
    setReview(choice) {
      assert.equal(reviewFilter.disabled, false);
      assert(['all', 'accepted', 'revision_requested', 'rejected', 'pending', 'unknown'].includes(choice));
      reviewFilter.value = choice;
      reviewFilter.change();
    },
    setSort(choice) {
      assert.equal(sortOrder.disabled, false);
      assert(['original', 'title-asc'].includes(choice));
      sortOrder.value = choice;
      sortOrder.change();
    },
    restoreDefaults() {
      assert.equal(restoreView.disabled, false);
      restoreView.click();
    },
    availabilityFilter,
    setAvailability(choice) {
      assert.equal(availabilityFilter.disabled, false);
      assert(['all', 'available', 'unavailable', 'unknown'].includes(choice));
      availabilityFilter.value = choice;
      availabilityFilter.change();
    },
    filter,
    setFilter(query) {
      assert.equal(filter.disabled, false);
      filter.value = query;
      filter.input();
    },
    status: refs.get('status'),
    project: refs.get('project-label'),
    rows: refs.get('records'),
    createdTags,
    select(...files) {
      input.files = files;
      return input.change();
    },
  };
}

function assertCleared(view, messagePattern = /No records displayed\.|No example selected\./) {
  assert.equal(view.project.textContent, 'No example displayed.');
  assert.equal(view.rows.children.length, 0);
  assert.match(view.status.textContent, messagePattern);
}
function rowFields(card) {
  const title = card.children[0];
  const list = card.children[1];
  assert.equal(card.tag, 'article');
  assert.equal(title.children[0].tag, 'h3');
  assert.equal(list.tag, 'dl');
  assert.deepEqual(list.children.map(node => node.tag), ['dt', 'dd', 'dt', 'dd', 'dt', 'dd']);
  return [
    title.children[0].textContent, title.children[1].textContent,
    ...list.children.map(node => node.textContent),
  ];
}

test('bundled fictional sample displays independent reported fields', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  assert.equal(view.project.textContent, 'Community reading cards');
  assert.equal(view.status.textContent, '3 fictional records displayed.');
  assert.deepEqual(view.rows.children.map(rowFields), [
    ['Reading circle guide', 'Source: Fictional meeting record A',
      'Saved copy (reported)', 'Available', 'Review (reported)', 'Accepted',
      'Reference label', 'samples/reading-circle-guide.txt'],
    ['Discussion prompts', 'Source: Fictional meeting record B',
      'Saved copy (reported)', 'Available', 'Review (reported)', 'Unknown',
      'Reference label', 'samples/discussion-prompts.txt'],
    ['Room layout note', 'Source: Fictional meeting record C',
      'Saved copy (reported)', 'Unknown', 'Review (reported)', 'Revision requested',
      'Reference label', 'No supplied reference'],
  ]);
  assert(!view.createdTags.includes('a'));
});

test('explicit pending and rejected choices and unavailable copy stay distinct', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => {
    data.records[0].review_state = 'pending';
    data.records[1].review_state = 'rejected';
    data.records[2].availability = 'unavailable';
  })));
  const fields = view.rows.children.map(rowFields);
  assert.deepEqual(fields.map(row => [row[3], row[5], row[7]]), [
    ['Available', 'Pending', 'samples/reading-circle-guide.txt'],
    ['Available', 'Rejected', 'samples/discussion-prompts.txt'],
    ['Unavailable', 'Revision requested', 'No supplied reference'],
  ]);
});

test('explicit empty list is not an invalid record or inferred decision', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => { data.records = []; })));
  assert.equal(view.project.textContent, sample.project_title);
  assert.equal(view.rows.children.length, 0);
  assert.equal(view.status.textContent, 'Example has no supplied records.');
});

test('ordinary Unicode display labels are retained exactly', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => {
    data.project_title = 'Fictional café reading';
    data.records[0].title = 'Café notes';
  })));
  assert.equal(view.project.textContent, 'Fictional café reading');
  assert.equal(rowFields(view.rows.children[0])[0], 'Café notes');
});

test('ordinary malformed or unsupported examples clear previously displayed rows', async t => {
  const cases = [
    ['unfinished JSON', '{'],
    ['unsupported identifier', changedSample(data => { data.schema = 'other-example'; })],
    ['missing source label', changedSample(data => { delete data.records[0].source_title; })],
    ['extra record field', changedSample(data => { data.records[0].extra = 'example'; })],
    ['unsupported review state', changedSample(data => { data.records[0].review_state = 'done'; })],
    ['blank project label', changedSample(data => { data.project_title = ' '; })],
    ['overlong label', changedSample(data => { data.records[0].title = 'x'.repeat(121); })],
    ['too many rows', changedSample(data => { data.records = Array(33).fill(data.records[0]); })],
    ['duplicate root key', JSON.stringify(sample).replace('"schema":', '"schema":"example","schema":')],
    ['non-null reference on unknown copy', changedSample(data => {
      data.records[2].artifact_ref = 'samples/reading-circle-guide.txt';
    })],
    ['available copy without reference', changedSample(data => { data.records[0].artifact_ref = null; })],
    ['unlisted fictional reference', changedSample(data => { data.records[0].artifact_ref = 'samples/other-note.txt'; })],
  ];
  for (const [name, content] of cases) {
    await t.test(name, async () => {
      const view = reader();
      await view.select(asSelectedFile(sampleBytes));
      assert.equal(view.rows.children.length, 3);
      await view.select(asSelectedFile(content));
      assertCleared(view, /^Unsupported or malformed example\. No records displayed\.$/);
    });
  }
});

test('empty or oversize selection is rejected before reading', async t => {
  for (const size of [0, 16385]) {
    await t.test(String(size), async () => {
      const view = reader();
      await view.select(asSelectedFile(sampleBytes));
      let reads = 0;
      await view.select({
        size,
        arrayBuffer: async () => { reads++; return new ArrayBuffer(0); },
      });
      assert.equal(reads, 0);
      assertCleared(view, /^Example must be nonempty and at most 16 KiB\. No records displayed\.$/);
    });
  }
});

test('a selected file read failure clears the previous example', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  await view.select({
    size: 5,
    arrayBuffer: async () => { throw Error('fictional read failure'); },
  });
  assertCleared(view, /^Unsupported or malformed example\. No records displayed\.$/);
});

test('empty selection and an unsupported second file clear the old display', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  await view.select();
  assertCleared(view);
  await view.select(asSelectedFile(sampleBytes));
  await view.select(asSelectedFile(sampleBytes), asSelectedFile(sampleBytes));
  assertCleared(view);
});

function pendingSample() {
  let complete;
  const wait = new Promise(resolve => { complete = resolve; });
  return {
    file: {size: sampleBytes.length, arrayBuffer: () => wait},
    complete: () => complete(sampleBytes.buffer.slice(sampleBytes.byteOffset,
      sampleBytes.byteOffset + sampleBytes.byteLength)),
  };
}

test('selection replacement clears the previous display and ignores a late successful read', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  const delayed = pendingSample();
  const oldTurn = view.select(delayed.file);
  assert.equal(view.rows.children.length, 0);
  assert.equal(view.status.textContent, 'Reading the selected example.');
  await view.select(asSelectedFile(changedSample(data => {
    data.project_title = 'Second fictional selection';
  })));
  delayed.complete();
  await oldTurn;
  assert.equal(view.project.textContent, 'Second fictional selection');
  assert.equal(view.rows.children.length, 3);
});

test('a late read cannot restore an older selection after a rejected replacement', async () => {
  const view = reader();
  const delayed = pendingSample();
  const oldTurn = view.select(delayed.file);
  await view.select(asSelectedFile('{'));
  assertCleared(view);
  delayed.complete();
  await oldTurn;
  assertCleared(view);
});

const allTitles = ['Reading circle guide', 'Discussion prompts', 'Room layout note'];
const visibleTitles = view => view.rows.children.map(card => rowFields(card)[0]);
function assertFilterReset(view, disabled) {
  assert.equal(view.filter.value, '');
  assert.equal(view.filter.disabled, disabled);
}

test('filter has a native label, help, and initial disabled state', () => {
  assert.match(html, /<label for="record-filter">Filter by title or source<\/label>/);
  assert.match(html, /<input id="record-filter" type="search" aria-describedby="filter-help" disabled>/);
  assert.match(html, /<p id="filter-help" class="help">Match any part of an artifact title or source label,/);
  const view = reader();
  assertFilterReset(view, true);
  assert.equal(view.rows.children.length, 0);
});

test('full title match preserves every rendered field', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  assertFilterReset(view, false);
  const first = rowFields(view.rows.children[0]);
  view.setFilter('Reading circle guide');
  assert.deepEqual(visibleTitles(view), ['Reading circle guide']);
  assert.deepEqual(rowFields(view.rows.children[0]), first);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
});

test('partial title and source matches retain supplied order', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('cussion');
  assert.deepEqual(visibleTitles(view), ['Discussion prompts']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
  view.setFilter('meeting record');
  assert.deepEqual(visibleTitles(view), allTitles);
  assert.equal(view.status.textContent, '3 of 3 fictional records displayed.');
  view.setFilter('record B');
  assert.deepEqual(visibleTitles(view), ['Discussion prompts']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
});

test('case-insensitive title and source matching', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('rOoM');
  assert.deepEqual(visibleTitles(view), ['Room layout note']);
  view.setFilter('FICtional MEETING RECORD B');
  assert.deepEqual(visibleTitles(view), ['Discussion prompts']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
});

test('empty and whitespace-only filters restore all original rows', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  const full = view.rows.children.map(rowFields);
  for (const query of ['', ' \t ']) {
    view.setFilter('discussion');
    assert.equal(view.rows.children.length, 1);
    view.setFilter(query);
    assert.deepEqual(view.rows.children.map(rowFields), full);
    assert.equal(view.status.textContent, '3 fictional records displayed.');
  }
});

test('no matches are explicit and another query restores matching rows', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('not present');
  assert.deepEqual(visibleTitles(view), []);
  assert.equal(view.project.textContent, sample.project_title);
  assert.equal(view.status.textContent, 'No matching records. 0 of 3 fictional records displayed.');
  view.setFilter('guide');
  assert.deepEqual(visibleTitles(view), ['Reading circle guide']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
});

test('filter searches title and source only, not status or reference', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  for (const query of ['accepted', 'samples/']) {
    view.setFilter(query);
    assert.deepEqual(visibleTitles(view), []);
    assert.equal(view.status.textContent, 'No matching records. 0 of 3 fictional records displayed.');
  }
});

test('new selection clears query immediately and displays all replacement rows', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('discussion');
  const delayed = pendingSample();
  const turn = view.select(delayed.file);
  assertFilterReset(view, true);
  assert.equal(view.rows.children.length, 0);
  assert.equal(view.status.textContent, 'Reading the selected example.');
  delayed.complete();
  await turn;
  assertFilterReset(view, false);
  assert.deepEqual(visibleTitles(view), allTitles);
  assert.equal(view.status.textContent, '3 fictional records displayed.');
});

test('invalid selection, read failure, and empty selection clear filter and rows', async () => {
  const view = reader();
  const actions = [
    [() => view.select(asSelectedFile('{')), /^Unsupported or malformed example\. No records displayed\.$/],
    [() => view.select({size: 5, arrayBuffer: async () => { throw Error('fictional read failure'); }}),
      /^Unsupported or malformed example\. No records displayed\.$/],
    [() => view.select(), /^No example selected\.$/],
  ];
  for (const [select, message] of actions) {
    await view.select(asSelectedFile(sampleBytes));
    assertFilterReset(view, false);
    assert.deepEqual(visibleTitles(view), allTitles);
    view.setFilter('room');
    await select();
    assertCleared(view, message);
    assertFilterReset(view, true);
  }
  await view.select(asSelectedFile(sampleBytes));
  assertFilterReset(view, false);
  assert.deepEqual(visibleTitles(view), allTitles);
});

test('valid empty dataset remains distinct from no matching rows', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('guide');
  await view.select(asSelectedFile(changedSample(data => { data.records = []; })));
  assertFilterReset(view, true);
  assert.deepEqual(visibleTitles(view), []);
  assert.equal(view.status.textContent, 'Example has no supplied records.');
});

test('late older read cannot restore a previous filter or dataset', async () => {
  const view = reader();
  const delayed = pendingSample();
  const oldTurn = view.select(delayed.file);
  await view.select(asSelectedFile(changedSample(data => {
    data.project_title = 'Second fictional selection';
    data.records[0].title = 'Garden invitation';
  })));
  view.setFilter('invitation');
  delayed.complete();
  await oldTurn;
  assert.equal(view.project.textContent, 'Second fictional selection');
  assert.equal(view.filter.value, 'invitation');
  assert.deepEqual(visibleTitles(view), ['Garden invitation']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
});

function assertAvailabilityReset(view, disabled) {
  assert.equal(view.availabilityFilter.value, 'all');
  assert.equal(view.availabilityFilter.disabled, disabled);
  assertFilterReset(view, disabled);
}

test('saved-copy selector has native label, help, fixed options and disabled default', () => {
  assert.match(html, /<label for="availability-filter">Filter by reported saved-copy state<\/label>/);
  assert.match(html, /<select id="availability-filter" aria-describedby="availability-help" disabled>/);
  assert.match(html, /<option value="all" selected>All saved-copy states<\/option>/);
  assert.match(html, /<option value="available">Available<\/option>/);
  assert.match(html, /<option value="unavailable">Unavailable<\/option>/);
  assert.match(html, /<option value="unknown">Unknown<\/option>/);
  assert.match(html, /<p id="availability-help" class="help">Matches the supplied copy state, not actual artifact/);
  assert.match(html, /select:focus-visible/);
  const view = reader();
  assertAvailabilityReset(view, true);
  assert.deepEqual(visibleTitles(view), []);
});

test('all is default; available preserves the first two rows and counts', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  assertAvailabilityReset(view, false);
  assert.deepEqual(visibleTitles(view), allTitles);
  assert.equal(view.status.textContent, '3 fictional records displayed.');
  const original = view.rows.children.map(rowFields);
  view.setAvailability('available');
  assert.deepEqual(view.rows.children.map(rowFields), original.slice(0, 2));
  assert.equal(view.status.textContent, '2 of 3 fictional records displayed.');
});

test('unknown returns its original review and reference fields; All restores rows', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  const original = view.rows.children.map(rowFields);
  view.setAvailability('unknown');
  assert.deepEqual(view.rows.children.map(rowFields), [original[2]]);
  assert.equal(original[2][3], 'Unknown');
  assert.equal(original[2][5], 'Revision requested');
  assert.equal(original[2][7], 'No supplied reference');
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
  view.setAvailability('all');
  assert.deepEqual(view.rows.children.map(rowFields), original);
  assert.equal(view.status.textContent, '3 fictional records displayed.');
});

test('unavailable with no matches is explicit and changing state recovers rows', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setAvailability('unavailable');
  assert.deepEqual(visibleTitles(view), []);
  assert.equal(view.status.textContent, 'No matching records. 0 of 3 fictional records displayed.');
  view.setAvailability('available');
  assert.deepEqual(visibleTitles(view), allTitles.slice(0, 2));
  assert.equal(view.status.textContent, '2 of 3 fictional records displayed.');
});

test('explicit unavailable copy remains distinct from accepted review', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => {
    data.records[0].availability = 'unavailable';
    data.records[0].artifact_ref = null;
  })));
  view.setAvailability('unavailable');
  assert.deepEqual(visibleTitles(view), ['Reading circle guide']);
  assert.deepEqual(rowFields(view.rows.children[0]), [
    'Reading circle guide', 'Source: Fictional meeting record A',
    'Saved copy (reported)', 'Unavailable', 'Review (reported)', 'Accepted',
    'Reference label', 'No supplied reference',
  ]);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
});

test('text and availability combine; clearing text retains reported state', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('record B');
  view.setAvailability('available');
  assert.deepEqual(visibleTitles(view), ['Discussion prompts']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
  view.setAvailability('unknown');
  assert.deepEqual(visibleTitles(view), []);
  assert.equal(view.status.textContent, 'No matching records. 0 of 3 fictional records displayed.');
  view.setFilter('');
  assert.equal(view.availabilityFilter.value, 'unknown');
  assert.deepEqual(visibleTitles(view), ['Room layout note']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
});

test('choosing All retains the text restriction until text is cleared', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setAvailability('unknown');
  view.setFilter('guide');
  assert.deepEqual(visibleTitles(view), []);
  assert.equal(view.status.textContent, 'No matching records. 0 of 3 fictional records displayed.');
  view.setAvailability('all');
  assert.equal(view.filter.value, 'guide');
  assert.deepEqual(visibleTitles(view), ['Reading circle guide']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
  view.setFilter('');
  assert.deepEqual(visibleTitles(view), allTitles);
  assert.equal(view.status.textContent, '3 fictional records displayed.');
});

test('pending replacement resets both filters immediately and restores defaults on load', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('record B');
  view.setAvailability('available');
  const delayed = pendingSample();
  const turn = view.select(delayed.file);
  assertAvailabilityReset(view, true);
  assert.deepEqual(visibleTitles(view), []);
  assert.equal(view.status.textContent, 'Reading the selected example.');
  delayed.complete();
  await turn;
  assertAvailabilityReset(view, false);
  assert.deepEqual(visibleTitles(view), allTitles);
  assert.equal(view.status.textContent, '3 fictional records displayed.');
});

test('invalid, failed, and empty selections reset both filter controls', async () => {
  const view = reader();
  const actions = [
    [() => view.select(asSelectedFile('{')), /^Unsupported or malformed example\. No records displayed\.$/],
    [() => view.select({size: 5, arrayBuffer: async () => { throw Error('fictional read failure'); }}),
      /^Unsupported or malformed example\. No records displayed\.$/],
    [() => view.select(), /^No example selected\.$/],
  ];
  for (const [select, message] of actions) {
    await view.select(asSelectedFile(sampleBytes));
    assertAvailabilityReset(view, false);
    view.setFilter('record B');
    view.setAvailability('available');
    await select();
    assertCleared(view, message);
    assertAvailabilityReset(view, true);
  }
  await view.select(asSelectedFile(sampleBytes));
  assertAvailabilityReset(view, false);
  assert.deepEqual(visibleTitles(view), allTitles);
});

test('valid empty dataset resets and disables both filters without no-match status', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('guide');
  view.setAvailability('available');
  await view.select(asSelectedFile(changedSample(data => { data.records = []; })));
  assertAvailabilityReset(view, true);
  assert.deepEqual(visibleTitles(view), []);
  assert.equal(view.status.textContent, 'Example has no supplied records.');
});

test('late older read preserves newer availability and text restrictions', async () => {
  const view = reader();
  const delayed = pendingSample();
  const oldTurn = view.select(delayed.file);
  await view.select(asSelectedFile(changedSample(data => {
    data.project_title = 'Second fictional selection';
    data.records[0].title = 'Garden invitation';
  })));
  view.setAvailability('available');
  view.setFilter('invitation');
  delayed.complete();
  await oldTurn;
  assert.equal(view.project.textContent, 'Second fictional selection');
  assert.equal(view.availabilityFilter.value, 'available');
  assert.equal(view.filter.value, 'invitation');
  assert.deepEqual(visibleTitles(view), ['Garden invitation']);
  assert.equal(view.status.textContent, '1 of 3 fictional records displayed.');
});

function assertWorkbenchDefaults(view, disabled) {
  assertAvailabilityReset(view, disabled);
  assert.equal(view.reviewFilter.value, 'all');
  assert.equal(view.sortOrder.value, 'original');
  assert.equal(view.reviewFilter.disabled, disabled);
  assert.equal(view.sortOrder.disabled, disabled);
  assert.equal(view.restoreView.disabled, disabled);
}

function assertMatching(view, titles, status) {
  assert.deepEqual(visibleTitles(view), titles);
  assert.equal(view.status.textContent, status);
}

const noMatch = 'No matching records. 0 of 3 fictional records displayed.';
const oneMatch = '1 of 3 fictional records displayed.';
const twoMatches = '2 of 3 fictional records displayed.';
const fullCount = '3 fictional records displayed.';

function selectAllControls(view) {
  view.setFilter('meeting record');
  view.setAvailability('available');
  view.setReview('unknown');
  view.setSort('title-asc');
}

test('workbench selectors and restore button have native labels, defaults and focus styling', () => {
  assert.match(html, /<label for="review-filter">Filter by reported review state<\/label>/);
  assert.match(html, /<select id="review-filter" aria-describedby="review-help" disabled>/);
  assert.match(html, /<option value="all" selected>All review states<\/option>/);
  assert.match(html, /<option value="accepted">Accepted<\/option>/);
  assert.match(html, /<option value="revision_requested">Revision requested<\/option>/);
  assert.match(html, /<option value="rejected">Rejected<\/option>/);
  assert.match(html, /<option value="pending">Pending<\/option>/);
  assert.match(html, /<option value="unknown">Unknown<\/option>/);
  assert.match(html, /<p id="review-help" class="help">/);
  assert.match(html, /<label for="sort-order">Sort displayed records<\/label>/);
  assert.match(html, /<select id="sort-order" aria-describedby="sort-help" disabled>/);
  assert.match(html, /<option value="original" selected>Supplied order<\/option>/);
  assert.match(html, /<option value="title-asc">Title A–Z<\/option>/);
  assert.match(html, /<p id="sort-help" class="help">/);
  assert.match(html, /<button class="restore-view" id="restore-view" type="button" aria-describedby="restore-help" disabled>Restore default view<\/button>/);
  assert.match(html, /<p id="restore-help" class="help">/);
  assert.match(html, /select:focus-visible, button:focus-visible/);
  const view = reader();
  assertWorkbenchDefaults(view, true);
  assert.deepEqual(visibleTitles(view), []);
});

test('accepted, revision requested and unknown review states preserve full row values', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  assertWorkbenchDefaults(view, false);
  const original = view.rows.children.map(rowFields);
  for (const [choice, index] of [['accepted', 0], ['revision_requested', 2], ['unknown', 1]]) {
    view.setReview(choice);
    assert.deepEqual(view.rows.children.map(rowFields), [original[index]]);
    assert.equal(view.status.textContent, oneMatch);
  }
  view.setReview('all');
  assert.deepEqual(view.rows.children.map(rowFields), original);
  assertMatching(view, allTitles, fullCount);
});

test('explicit pending and rejected reviews remain distinct from unknown and copy state', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => {
    data.records[0].review_state = 'pending';
    data.records[1].review_state = 'rejected';
  })));
  view.setReview('pending');
  assertMatching(view, ['Reading circle guide'], oneMatch);
  assert.deepEqual(rowFields(view.rows.children[0]).slice(2, 6),
    ['Saved copy (reported)', 'Available', 'Review (reported)', 'Pending']);
  view.setReview('rejected');
  assertMatching(view, ['Discussion prompts'], oneMatch);
  assert.deepEqual(rowFields(view.rows.children[0]).slice(2, 6),
    ['Saved copy (reported)', 'Available', 'Review (reported)', 'Rejected']);
  view.setReview('unknown');
  assertMatching(view, [], noMatch);
});

test('review no-match is explicit and changing review recovers rows', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setReview('rejected');
  assertMatching(view, [], noMatch);
  assert.equal(view.project.textContent, sample.project_title);
  view.setReview('revision_requested');
  assertMatching(view, ['Room layout note'], oneMatch);
});

test('text, availability and review restrictions combine using AND', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  selectAllControls(view);
  assertMatching(view, ['Discussion prompts'], oneMatch);
  view.setAvailability('unknown');
  assertMatching(view, [], noMatch);
  view.setReview('revision_requested');
  assertMatching(view, ['Room layout note'], oneMatch);
  view.setFilter('guide');
  assertMatching(view, [], noMatch);
});

test('clearing review All retains text and availability restrictions', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('meeting record');
  view.setAvailability('available');
  view.setReview('accepted');
  assertMatching(view, ['Reading circle guide'], oneMatch);
  view.setReview('all');
  assert.equal(view.filter.value, 'meeting record');
  assert.equal(view.availabilityFilter.value, 'available');
  assertMatching(view, allTitles.slice(0, 2), twoMatches);
});

test('title sort and original order preserve full records and unfiltered count', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  const original = view.rows.children.map(rowFields);
  assertMatching(view, allTitles, fullCount);
  view.setSort('title-asc');
  assert.deepEqual(view.rows.children.map(rowFields), [original[1], original[0], original[2]]);
  assertMatching(view, ['Discussion prompts', 'Reading circle guide', 'Room layout note'], fullCount);
  view.setSort('original');
  assert.deepEqual(view.rows.children.map(rowFields), original);
  assertMatching(view, allTitles, fullCount);
});

test('case-insensitive title ties keep distinct sources in supplied order', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => {
    data.records[0].title = 'Same title';
    data.records[1].title = 'same TITLE';
    data.records[2].title = 'Alpha';
  })));
  const original = view.rows.children.map(rowFields);
  view.setSort('title-asc');
  assert.deepEqual(view.rows.children.map(rowFields), [original[2], original[0], original[1]]);
  assertMatching(view, ['Alpha', 'Same title', 'same TITLE'], fullCount);
  assert.equal(rowFields(view.rows.children[1])[1], 'Source: Fictional meeting record A');
  assert.equal(rowFields(view.rows.children[2])[1], 'Source: Fictional meeting record B');
  view.setSort('original');
  assert.deepEqual(view.rows.children.map(rowFields), original);
});

test('title sorting uses deterministic lowercase code-unit order for Unicode', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => {
    data.records[0].title = 'Élan';
    data.records[1].title = 'zebra';
    data.records[2].title = 'Amber';
  })));
  view.setSort('title-asc');
  assertMatching(view, ['Amber', 'zebra', 'Élan'], fullCount);
});

test('sort operates on the filtered subset without changing active restrictions', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('meeting record');
  view.setAvailability('available');
  assertMatching(view, allTitles.slice(0, 2), twoMatches);
  view.setSort('title-asc');
  assertMatching(view, ['Discussion prompts', 'Reading circle guide'], twoMatches);
  view.setReview('accepted');
  assertMatching(view, ['Reading circle guide'], oneMatch);
  view.setReview('all');
  assertMatching(view, ['Discussion prompts', 'Reading circle guide'], twoMatches);
  view.setSort('original');
  assertMatching(view, allTitles.slice(0, 2), twoMatches);
  assert.equal(view.filter.value, 'meeting record');
  assert.equal(view.availabilityFilter.value, 'available');
});

test('restore default view clears all restrictions without rereading and is idempotent', async () => {
  const view = reader();
  let reads = 0;
  const selected = asSelectedFile(sampleBytes);
  await view.select({size: selected.size, arrayBuffer: async () => {
    reads++;
    return selected.arrayBuffer();
  }});
  const original = view.rows.children.map(rowFields);
  selectAllControls(view);
  view.setFilter('not present');
  assertMatching(view, [], noMatch);
  for (let i = 0; i < 2; i++) {
    view.restoreDefaults();
    assertWorkbenchDefaults(view, false);
    assert.deepEqual(view.rows.children.map(rowFields), original);
    assertMatching(view, allTitles, fullCount);
    assert.equal(view.project.textContent, sample.project_title);
    assert.equal(reads, 1);
  }
});

test('new delayed selection resets all workbench controls until successful load', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  selectAllControls(view);
  const delayed = pendingSample();
  const turn = view.select(delayed.file);
  assertWorkbenchDefaults(view, true);
  assert.deepEqual(visibleTitles(view), []);
  assert.equal(view.status.textContent, 'Reading the selected example.');
  delayed.complete();
  await turn;
  assertWorkbenchDefaults(view, false);
  assertMatching(view, allTitles, fullCount);
});

test('invalid, failed and empty selections reset every workbench control and allow retry', async () => {
  const view = reader();
  const actions = [
    [() => view.select(asSelectedFile('{')), /^Unsupported or malformed example\. No records displayed\.$/],
    [() => view.select({size: 5, arrayBuffer: async () => { throw Error('fictional read failure'); }}),
      /^Unsupported or malformed example\. No records displayed\.$/],
    [() => view.select(), /^No example selected\.$/],
  ];
  for (const [select, message] of actions) {
    await view.select(asSelectedFile(sampleBytes));
    assertWorkbenchDefaults(view, false);
    selectAllControls(view);
    await select();
    assertCleared(view, message);
    assertWorkbenchDefaults(view, true);
  }
  await view.select(asSelectedFile(sampleBytes));
  assertWorkbenchDefaults(view, false);
  assertMatching(view, allTitles, fullCount);
});

test('valid empty dataset restores disabled defaults, not the filtered no-match state', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  selectAllControls(view);
  await view.select(asSelectedFile(changedSample(data => { data.records = []; })));
  assertWorkbenchDefaults(view, true);
  assertMatching(view, [], 'Example has no supplied records.');
});

test('late older selection cannot change the current sorted and filtered view', async () => {
  const view = reader();
  const delayed = pendingSample();
  const oldTurn = view.select(delayed.file);
  await view.select(asSelectedFile(changedSample(data => {
    data.project_title = 'Second fictional selection';
    data.records[1].title = 'Garden invitation';
  })));
  selectAllControls(view);
  assertMatching(view, ['Garden invitation'], oneMatch);
  delayed.complete();
  await oldTurn;
  assert.equal(view.project.textContent, 'Second fictional selection');
  assert.equal(view.filter.value, 'meeting record');
  assert.equal(view.availabilityFilter.value, 'available');
  assert.equal(view.reviewFilter.value, 'unknown');
  assert.equal(view.sortOrder.value, 'title-asc');
  assertMatching(view, ['Garden invitation'], oneMatch);
});

const bundledReviewCounts = [1, 1, 0, 0, 1];
const zeroReviewCounts = [0, 0, 0, 0, 0];
const unavailableReviewNote = 'No fictional example displayed. Review counts are unavailable.';

const bundledAvailabilityCounts = [2, 0, 1];
const zeroAvailabilityCounts = [0, 0, 0];

function assertUnavailableAvailabilityCounts(view) {
  assert.equal(view.availabilityCountsTable.hidden, true);
  assert.equal(view.availabilityCountsNote.textContent,
    'No fictional example displayed. Reported copy counts are unavailable.');
  assert.deepEqual(view.availabilityCountCells.map(cell => cell.all.textContent), ['', '', '']);
  assert.deepEqual(view.availabilityCountCells.map(cell => cell.visible.textContent), ['', '', '']);
}

function assertAvailabilityCounts(view, all, visible) {
  assert.equal(view.availabilityCountsTable.hidden, false);
  assert.deepEqual(view.availabilityCountCells.map(cell => cell.all.textContent), all.map(String));
  assert.deepEqual(view.availabilityCountCells.map(cell => cell.visible.textContent), visible.map(String));
  const allCount = all.reduce((sum, n) => sum + n, 0);
  const visibleCount = visible.reduce((sum, n) => sum + n, 0);
  assert.equal(view.availabilityCountsNote.textContent,
    'All records: ' + allCount + '. Currently visible: ' + visibleCount +
    '. Counts reflect supplied saved-copy states only, not verified physical availability.');
  assert.equal(view.rows.children.length, visibleCount);
}

test('availability summary has a reported heading, qualified caption and three scoped rows', () => {
  assert.match(html, /<section class="availability-summary" aria-labelledby="availability-counts-heading">/);
  assert.match(html, /<h3 id="availability-counts-heading">Reported saved-copy availability summary<\/h3>/);
  assert.match(html, /<p id="availability-counts-note" class="help">No fictional example displayed\. Reported copy counts are unavailable\.<\/p>/);
  assert.match(html, /<table id="availability-counts" aria-describedby="availability-counts-note" hidden>/);
  assert.match(html, /<caption>Counts of supplied saved-copy labels \(not verified physical availability\)<\/caption>/);
  assert.match(html, /<th scope="col">Reported saved-copy state<\/th><th scope="col">All records<\/th><th scope="col">Currently visible<\/th>/);
  for (const state of availabilityStates) {
    const label = state[0].toUpperCase() + state.slice(1);
    assert(html.includes('<tr><th scope="row">' + label + '</th><td id="availability-all-' +
      state + '"></td><td id="availability-visible-' + state + '"></td></tr>'));
  }
});

test('availability before selection is unavailable, while bundled and empty datasets count explicit zeroes', async () => {
  const view = reader();
  assertUnavailableAvailabilityCounts(view);
  await view.select(asSelectedFile(sampleBytes));
  assertAvailabilityCounts(view, bundledAvailabilityCounts, bundledAvailabilityCounts);
  await view.select(asSelectedFile(changedSample(data => { data.records = []; })));
  assertAvailabilityCounts(view, zeroAvailabilityCounts, zeroAvailabilityCounts);
  assertMatching(view, [], 'Example has no supplied records.');
});

test('availability counts each row, all filter combinations, explicit no-match and reset', async () => {
  const view = reader();
  const file = asSelectedFile(changedSample(data => {
    data.records.push({...data.records[0], availability: 'unavailable', artifact_ref: null});
    data.records.push({...data.records[0]});
  }));
  let reads = 0;
  await view.select({size: file.size, arrayBuffer: async () => { reads++; return file.arrayBuffer(); }});
  const all = [3, 1, 1];
  assertAvailabilityCounts(view, all, all);
  view.setFilter('reading circle');
  assertAvailabilityCounts(view, all, [2, 1, 0]);
  view.setReview('accepted');
  assertAvailabilityCounts(view, all, [2, 1, 0]);
  view.setAvailability('unavailable');
  assertAvailabilityCounts(view, all, [0, 1, 0]);
  view.setSort('title-asc');
  assertAvailabilityCounts(view, all, [0, 1, 0]);
  view.setAvailability('unknown');
  assertAvailabilityCounts(view, all, zeroAvailabilityCounts);
  view.restoreDefaults();
  assertAvailabilityCounts(view, all, all);
  assertWorkbenchDefaults(view, false);
  assert.equal(reads, 1);
  view.setAvailability('unknown');
  assertAvailabilityCounts(view, all, [0, 0, 1]);
});

test('new pending, invalid, failed and cleared selections discard both availability columns', async () => {
  const view = reader();
  const actions = [
    () => view.select(asSelectedFile('{')),
    () => view.select({size: 5, arrayBuffer: async () => { throw Error('fictional read failure'); }}),
    () => view.select(),
  ];
  for (const select of actions) {
    await view.select(asSelectedFile(sampleBytes));
    view.setAvailability('unknown');
    assertAvailabilityCounts(view, bundledAvailabilityCounts, [0, 0, 1]);
    await select();
    assertUnavailableAvailabilityCounts(view);
  }
  await view.select(asSelectedFile(sampleBytes));
  const delayed = pendingSample();
  const turn = view.select(delayed.file);
  assertUnavailableAvailabilityCounts(view);
  delayed.complete();
  await turn;
  assertAvailabilityCounts(view, bundledAvailabilityCounts, bundledAvailabilityCounts);
});

test('late older selection cannot overwrite changed availability counts or current filters', async () => {
  const view = reader();
  const delayed = pendingSample();
  const oldTurn = view.select(delayed.file);
  await view.select(asSelectedFile(changedSample(data => {
    data.records[0].availability = 'unavailable';
    data.records[0].artifact_ref = null;
  })));
  view.setReview('accepted');
  assertAvailabilityCounts(view, [1, 1, 1], [0, 1, 0]);
  delayed.complete();
  await oldTurn;
  assertAvailabilityCounts(view, [1, 1, 1], [0, 1, 0]);
  assert.equal(view.reviewFilter.value, 'accepted');
  assertMatching(view, ['Reading circle guide'], oneMatch);
});

function assertUnavailableReviewCounts(view) {
  assert.equal(view.reviewCountsTable.hidden, true);
  assert.equal(view.reviewCountsNote.textContent, unavailableReviewNote);
  assert.deepEqual(view.reviewCountCells.map(cell => cell.all.textContent), ['', '', '', '', '']);
  assert.deepEqual(view.reviewCountCells.map(cell => cell.visible.textContent), ['', '', '', '', '']);
}

function assertReviewCounts(view, all, visible) {
  assert.equal(view.reviewCountsTable.hidden, false);
  assert.deepEqual(view.reviewCountCells.map(cell => cell.all.textContent), all.map(String));
  assert.deepEqual(view.reviewCountCells.map(cell => cell.visible.textContent), visible.map(String));
  const allCount = all.reduce((sum, n) => sum + n, 0);
  const visibleCount = visible.reduce((sum, n) => sum + n, 0);
  assert.equal(view.reviewCountsNote.textContent,
    'All records: ' + allCount + '. Currently visible: ' + visibleCount + '. Counts reflect supplied review states only.');
  assert.equal(view.rows.children.length, visibleCount);
}

test('review count summary has semantic heading, caption, scoped table headers and all five rows', () => {
  assert.match(html, /<section class="review-summary" aria-labelledby="review-counts-heading">/);
  assert.match(html, /<h3 id="review-counts-heading">Reported review-state summary<\/h3>/);
  assert.match(html, /<p id="review-counts-note" class="help">No fictional example displayed\. Review counts are unavailable\.<\/p>/);
  assert.match(html, /<table id="review-counts" aria-describedby="review-counts-note" hidden>/);
  assert.match(html, /<caption>Counts of supplied review labels<\/caption>/);
  assert.match(html, /<th scope="col">Reported review state<\/th><th scope="col">All records<\/th><th scope="col">Currently visible<\/th>/);
  const labels = ['Accepted', 'Revision requested', 'Rejected', 'Pending', 'Unknown'];
  for (let i = 0; i < labels.length; i++) {
    const state = reviewStates[i];
    assert(html.includes('<tr><th scope="row">' + labels[i] + '</th><td id="review-all-' +
      state + '"></td><td id="review-visible-' + state + '"></td></tr>'));
  }
  assert.match(html, /<p id="status" class="status" role="status" aria-live="polite">No example selected\.<\/p>/);
});

test('initial no-selection summary is unavailable rather than zero counts', () => {
  const view = reader();
  assertUnavailableReviewCounts(view);
  assert.equal(view.status.textContent, 'No example selected.');
  assert.equal(view.rows.children.length, 0);
});

test('bundled summary explicitly counts each review state including zeroes', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  assertMatching(view, allTitles, fullCount);
  assertReviewCounts(view, bundledReviewCounts, bundledReviewCounts);
});

test('all five reported review states include distinct pending and unknown counts', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => {
    data.records.push({...data.records[0], title: 'Pending fictional note', review_state: 'pending'});
    data.records.push({...data.records[1], title: 'Rejected fictional note', review_state: 'rejected'});
  })));
  assertReviewCounts(view, [1, 1, 1, 1, 1], [1, 1, 1, 1, 1]);
  assert.equal(view.status.textContent, '5 fictional records displayed.');
});

test('review summary counts repeated entries, not distinct titles', async () => {
  const view = reader();
  await view.select(asSelectedFile(changedSample(data => {
    data.records.push({...data.records[0]});
  })));
  assertReviewCounts(view, [2, 1, 0, 0, 1], [2, 1, 0, 0, 1]);
  view.setReview('accepted');
  assertReviewCounts(view, [2, 1, 0, 0, 1], [2, 0, 0, 0, 0]);
  assertMatching(view, ['Reading circle guide', 'Reading circle guide'], '2 of 4 fictional records displayed.');
});

test('combined filters retain all-record counts and update visible review counts', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setFilter('record B');
  view.setAvailability('available');
  view.setReview('unknown');
  assertMatching(view, ['Discussion prompts'], oneMatch);
  assertReviewCounts(view, bundledReviewCounts, [0, 0, 0, 0, 1]);
});

test('review counts reflect supplied independent copy state and explicit no matches', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setAvailability('unknown');
  assertMatching(view, ['Room layout note'], oneMatch);
  assertReviewCounts(view, bundledReviewCounts, [0, 1, 0, 0, 0]);
  view.setReview('accepted');
  assertMatching(view, [], noMatch);
  assertReviewCounts(view, bundledReviewCounts, zeroReviewCounts);
});

test('sort alone changes row order but not all or visible review counts', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  view.setSort('title-asc');
  assertMatching(view, ['Discussion prompts', 'Reading circle guide', 'Room layout note'], fullCount);
  assertReviewCounts(view, bundledReviewCounts, bundledReviewCounts);
});

test('restore reconciles visible review counts to all records without rereading', async () => {
  const view = reader();
  let reads = 0;
  const file = asSelectedFile(sampleBytes);
  await view.select({size: file.size, arrayBuffer: async () => {
    reads++;
    return file.arrayBuffer();
  }});
  selectAllControls(view);
  assertReviewCounts(view, bundledReviewCounts, [0, 0, 0, 0, 1]);
  view.restoreDefaults();
  assertWorkbenchDefaults(view, false);
  assertMatching(view, allTitles, fullCount);
  assertReviewCounts(view, bundledReviewCounts, bundledReviewCounts);
  assert.equal(reads, 1);
});

test('valid empty dataset shows explicit zeros rather than unavailable review counts', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  selectAllControls(view);
  await view.select(asSelectedFile(changedSample(data => { data.records = []; })));
  assertReviewCounts(view, zeroReviewCounts, zeroReviewCounts);
  assertWorkbenchDefaults(view, true);
  assertMatching(view, [], 'Example has no supplied records.');
});

test('replacement pending state immediately clears prior review counts', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  selectAllControls(view);
  const delayed = pendingSample();
  const turn = view.select(delayed.file);
  assertUnavailableReviewCounts(view);
  assert.equal(view.rows.children.length, 0);
  assert.equal(view.status.textContent, 'Reading the selected example.');
  delayed.complete();
  await turn;
  assertReviewCounts(view, bundledReviewCounts, bundledReviewCounts);
  assertMatching(view, allTitles, fullCount);
});

test('invalid, failed and empty selections clear both review count columns and allow retry', async () => {
  const view = reader();
  const actions = [
    [() => view.select(asSelectedFile('{')), /^Unsupported or malformed example\. No records displayed\.$/],
    [() => view.select({size: 5, arrayBuffer: async () => { throw Error('fictional read failure'); }}),
      /^Unsupported or malformed example\. No records displayed\.$/],
    [() => view.select(), /^No example selected\.$/],
  ];
  for (const [select, message] of actions) {
    await view.select(asSelectedFile(sampleBytes));
    selectAllControls(view);
    assertReviewCounts(view, bundledReviewCounts, [0, 0, 0, 0, 1]);
    await select();
    assertCleared(view, message);
    assertUnavailableReviewCounts(view);
  }
  await view.select(asSelectedFile(sampleBytes));
  assertReviewCounts(view, bundledReviewCounts, bundledReviewCounts);
});

test('late older read cannot replace newer review counts or active filtered rows', async () => {
  const view = reader();
  const delayed = pendingSample();
  const oldTurn = view.select(delayed.file);
  await view.select(asSelectedFile(changedSample(data => {
    data.project_title = 'Second fictional selection';
    data.records[0].review_state = 'pending';
    data.records[1].review_state = 'rejected';
    data.records[2].review_state = 'unknown';
  })));
  view.setReview('rejected');
  assertReviewCounts(view, [0, 0, 1, 1, 1], [0, 0, 1, 0, 0]);
  delayed.complete();
  await oldTurn;
  assert.equal(view.project.textContent, 'Second fictional selection');
  assert.equal(view.reviewFilter.value, 'rejected');
  assertMatching(view, ['Discussion prompts'], oneMatch);
  assertReviewCounts(view, [0, 0, 1, 1, 1], [0, 0, 1, 0, 0]);
});

test('multiple matches reorder under every active filter while both review counts reconcile through reset', async () => {
  const view = reader();
  const file = asSelectedFile(changedSample(data => {
    data.records[0].title = 'Zulu guide';
    data.records[1].title = 'Amber prompts';
    data.records[1].review_state = 'accepted';
    data.records.push(
      {...data.records[0], title: 'Beta note', source_title: 'Fictional archive D'},
      {...data.records[1], title: 'Cedar note', source_title: 'Fictional meeting record E', review_state: 'unknown'},
      {...data.records[0], title: 'Delta note', source_title: 'Fictional meeting record F',
        availability: 'unknown', artifact_ref: null},
    );
  }));
  let reads = 0;
  await view.select({size: file.size, arrayBuffer: async () => {
    reads++;
    return file.arrayBuffer();
  }});
  const titles = ['Zulu guide', 'Amber prompts', 'Room layout note', 'Beta note', 'Cedar note', 'Delta note'];
  const all = [4, 1, 0, 0, 1];
  const matched = [2, 0, 0, 0, 0];
  const original = view.rows.children.map(rowFields);
  assertMatching(view, titles, '6 fictional records displayed.');
  assertReviewCounts(view, all, all);

  view.setFilter('  MEETING RECORD  ');
  view.setAvailability('available');
  view.setReview('accepted');
  assertMatching(view, ['Zulu guide', 'Amber prompts'], '2 of 6 fictional records displayed.');
  assert.deepEqual(view.rows.children.map(rowFields), [original[0], original[1]]);
  assertReviewCounts(view, all, matched);

  view.setSort('title-asc');
  assertMatching(view, ['Amber prompts', 'Zulu guide'], '2 of 6 fictional records displayed.');
  assert.deepEqual(view.rows.children.map(rowFields), [original[1], original[0]]);
  assertReviewCounts(view, all, matched);
  assert.equal(view.filter.value, '  MEETING RECORD  ');
  assert.equal(view.availabilityFilter.value, 'available');
  assert.equal(view.reviewFilter.value, 'accepted');
  assert.equal(view.sortOrder.value, 'title-asc');

  view.restoreDefaults();
  assertWorkbenchDefaults(view, false);
  assertMatching(view, titles, '6 fictional records displayed.');
  assert.deepEqual(view.rows.children.map(rowFields), original);
  assertReviewCounts(view, all, all);
  assert.equal(reads, 1);
});

test('distinct delayed replacement discards all prior view restrictions and review counts', async () => {
  const view = reader();
  await view.select(asSelectedFile(sampleBytes));
  selectAllControls(view);
  assertMatching(view, ['Discussion prompts'], oneMatch);
  assertReviewCounts(view, bundledReviewCounts, [0, 0, 0, 0, 1]);

  const replacement = asSelectedFile(changedSample(data => {
    data.project_title = 'Replacement fictional reading cards';
    data.records = data.records.slice(0, 2);
    data.records[0].title = 'Zebra note';
    data.records[0].source_title = 'Fictional new source A';
    data.records[0].review_state = 'pending';
    data.records[1].title = 'Amber note';
    data.records[1].source_title = 'Fictional new source B';
    data.records[1].review_state = 'rejected';
  }));
  let complete;
  const waiting = new Promise(resolve => { complete = resolve; });
  let reads = 0;
  const turn = view.select({size: replacement.size, arrayBuffer: () => {
    reads++;
    return waiting;
  }});
  assertWorkbenchDefaults(view, true);
  assertUnavailableReviewCounts(view);
  assert.equal(view.rows.children.length, 0);
  assert.equal(view.project.textContent, 'No example displayed.');
  assert.equal(view.status.textContent, 'Reading the selected example.');

  complete(await replacement.arrayBuffer());
  await turn;
  assertWorkbenchDefaults(view, false);
  assert.equal(view.project.textContent, 'Replacement fictional reading cards');
  assertMatching(view, ['Zebra note', 'Amber note'], '2 fictional records displayed.');
  assert.deepEqual(view.rows.children.map(rowFields), [
    ['Zebra note', 'Source: Fictional new source A', 'Saved copy (reported)', 'Available',
      'Review (reported)', 'Pending', 'Reference label', 'samples/reading-circle-guide.txt'],
    ['Amber note', 'Source: Fictional new source B', 'Saved copy (reported)', 'Available',
      'Review (reported)', 'Rejected', 'Reference label', 'samples/discussion-prompts.txt'],
  ]);
  assertReviewCounts(view, [0, 0, 1, 1, 0], [0, 0, 1, 1, 0]);
  assert.equal(reads, 1);
});
