import { anxo } from './anxo';
import { carmina } from './carmina';
import { dorinda } from './dorinda';
import { maruxa } from './maruxa';
import type { Person, PersonId } from './person';
import { pura } from './pura';
import { suso } from './suso';

export type { Person, PersonId } from './person';

export const PEOPLE: Record<PersonId, Person> = { maruxa, dorinda, suso, carmina, pura, anxo };
export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
