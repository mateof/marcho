import { dorinda } from './dorinda';
import { maruxa } from './maruxa';
import type { Person, PersonId } from './person';
import { suso } from './suso';

export type { Person, PersonId } from './person';

export const PEOPLE: Record<PersonId, Person> = { maruxa, dorinda, suso };
export const PERSON_IDS = Object.keys(PEOPLE) as PersonId[];
