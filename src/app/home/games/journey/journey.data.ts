import { Journey } from './journey.model';
import { PROPHETS_PHASE_1 } from './data/prophets_phase1';
import { PROPHETS_PHASE_2 } from './data/prophets_phase2';
import { PROPHETS_PHASE_3 } from './data/prophets_phase3';
import { PROPHETS_PHASE_4 } from './data/prophets_phase4';
import {
    AYYUB_JOURNEY,
    SHUAYB_JOURNEY,
    DAWUD_JOURNEY,
    YUNUS_JOURNEY,
    ZAKARIYYA_JOURNEY
} from './data/prophets_expanded';
import { MUHAMMAD_JOURNEY } from './data/muhammad';

const findById = (list: Journey[], id: string): Journey => {
    const match = list.find(j => j.id === id);
    if (!match) {
        throw new Error(`Missing Prophet journey data for id: ${id}`);
    }
    return match;
};

// Chronological timeline spanning 19 Prophets
export const PROPHET_JOURNEYS: Journey[] = [
    ...PROPHETS_PHASE_1,               // Adam, Idris, Nuh
    ...PROPHETS_PHASE_2,               // Hud, Salih, Ibrahim
    ...PROPHETS_PHASE_3,               // Lut, Ismail, Ishaq, Yusuf
    AYYUB_JOURNEY,                     // Ayyub (AS)
    SHUAYB_JOURNEY,                    // Shu'ayb (AS)
    findById(PROPHETS_PHASE_4, 'musa'),     // Musa (AS)
    DAWUD_JOURNEY,                     // Dawud (AS)
    findById(PROPHETS_PHASE_4, 'sulayman'), // Sulayman (AS)
    YUNUS_JOURNEY,                     // Yunus (AS)
    ZAKARIYYA_JOURNEY,                 // Zakariyya (AS)
    findById(PROPHETS_PHASE_4, 'isa'),      // Isa (AS)
    MUHAMMAD_JOURNEY                   // Muhammad (SAW)
];
