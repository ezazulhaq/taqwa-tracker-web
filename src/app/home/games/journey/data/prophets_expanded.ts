import { Journey } from '../journey.model';

export const AYYUB_JOURNEY: Journey = {
    id: 'ayyub',
    prophetName: 'Ayyub (AS)',
    title: 'The Pinnacle of Patience',
    description: 'Walk through the staggering trial of Ayyub (AS), who lost wealth, children, and health yet answered decades of affliction with unbroken gratitude.',
    icon: '🌿',
    themeColor: 'emerald',
    era: 'patriarchs',
    keyLessons: [
        'Gratitude in abundance builds the spiritual anchor needed when blessings are tested.',
        'True patience (Sabr) turns inward pain into humble supplication to Allah, never bitterness.',
        'Never confuse bodily hardship with abandonment by Allah; His mercy arrives at the exact moment wisdom decrees.',
        'Devoted companionship and family loyalty in adversity carry immense honor before Allah.'
    ],
    scenes: [
        {
            id: 'start',
            title: 'The Test of Abundance',
            text: 'In the fertile lands of Ash-Sham, Ayyub (AS) was blessed with vast herds, thriving fields, righteous children, and robust health. Yet none of this wealth ever entered his heart. Every morning he fed the hungry, sheltered travelers, and thanked Allah endlessly for temporary trusts held in his hands.',
            themeColor: 'emerald',
            imageHint: '🌾',
            quranRef: 'Surah Sad 38:41',
            moralLesson: 'Holding worldly blessings lightly in the hand rather than tightly in the heart prepares the soul for every season.',
            choices: [
                {
                    text: 'Share wealth generously and treat every blessing as a passing trust from Allah.',
                    nextSceneId: 'loss',
                    wisdomAdded: 3,
                    feedback: 'Gratitude in times of ease anchors the heart before trials ever arrive.'
                },
                {
                    text: 'Credit your own clever management and guard your comfort above all else.',
                    nextSceneId: 'loss',
                    wisdomAdded: 0,
                    feedback: 'Forgetting the Giver leaves a person fragile the moment worldly supports are removed.'
                }
            ]
        },
        {
            id: 'loss',
            title: 'Stripped of Earthly Comfort',
            text: 'In a devastating sequence of trials, all of Ayyub\'s pastures withered, his livestock perished, and a sudden collapse claimed his beloved children. As mourners rushed to break the shattering news, expecting despair or rebellion, Ayyub calmly lowered his forehead in submission.',
            themeColor: 'slate',
            imageHint: '🍂',
            quranRef: 'Surah Al-Anbiya 21:83',
            moralLesson: 'The Creator who gives blessings without owing us a single thing remains worthy of praise when He reclaims them.',
            choices: [
                {
                    text: 'Say calmly: "To Allah belongs what He took and what He left; praised be He in every state."',
                    nextSceneId: 'affliction',
                    wisdomAdded: 4,
                    feedback: 'He recognized that ownership belongs exclusively to Allah, leaving zero room for bitterness.'
                },
                {
                    text: 'Ask in anger why faithful worship was repaid with sudden ruin.',
                    nextSceneId: 'affliction',
                    wisdomAdded: 0,
                    feedback: 'Allah tests His most beloved servants so their rank rises beyond ordinary deeds.'
                }
            ]
        },
        {
            id: 'affliction',
            title: 'Years of Silent Endurance',
            text: 'Soon a severe, painful skin affliction struck Ayyub\'s entire body for eighteen long years. Friends drifted away from his doorstep; only his fiercely loyal wife remained beside him, working tirelessly with her own hands to provide daily bread. Though his strength faded, his tongue never ceased remembering Allah.',
            themeColor: 'amber',
            imageHint: '⏳',
            quranRef: 'Surah Sad 38:41-42',
            moralLesson: 'When outward strength disappears, guarding the tongue from complaint preserves inner dignity.',
            choices: [
                {
                    text: 'Guard your tongue from complaint and preserve tenderness toward your loyal spouse.',
                    nextSceneId: 'prayer',
                    wisdomAdded: 4,
                    feedback: 'True patience means grieving gently without accusing the Creator or wounding those who care for you.'
                },
                {
                    text: 'Demand to know when neighbors will stop whispering and relief will come.',
                    nextSceneId: 'prayer',
                    wisdomAdded: 1,
                    feedback: 'Focus shifts outward when we seek validation from people rather than quiet nearness to Allah.'
                }
            ]
        },
        {
            id: 'prayer',
            title: 'The Whisper of Al-Arham',
            text: 'At last, when his physical frailty reached its limit, Ayyub turned gently toward heaven—not demanding healing, nor claiming entitlement. With extraordinary courtesy he whispered: "Indeed, adversity has touched me, and You are the Most Merciful of the merciful."',
            themeColor: 'indigo',
            imageHint: '🤲',
            quranRef: 'Surah Al-Anbiya 21:83',
            moralLesson: 'The finest du\'a simply states our helplessness beside Allah\'s boundless mercy.',
            choices: [
                {
                    text: 'Pour out your need with quiet adab (courtesy), trusting Allah\'s mercy completely.',
                    nextSceneId: 'finish',
                    wisdomAdded: 5,
                    feedback: 'Notice how he never even issued a demand—calling upon Ar-Rahim\'s mercy was enough.'
                }
            ]
        },
        {
            id: 'finish',
            title: 'The Healing Spring',
            text: 'Allah answered immediately: "Strike the earth with your foot; here is a cool spring to bathe in and drink!" As cool water washed over him, every wound vanished and youthful vigor returned. Allah restored his family and doubled his blessings, enshrining Ayyub (AS) forever as "an excellent servant; indeed, he was one who repeatedly turned back to Allah."',
            themeColor: 'emerald',
            imageHint: '💧',
            quranRef: 'Surah Sad 38:42-44',
            moralLesson: 'No prolonged night of hardship can outlast the dawn of Allah\'s restorative mercy.',
            choices: []
        }
    ]
};

export const SHUAYB_JOURNEY: Journey = {
    id: 'shuayb',
    prophetName: 'Shu\'ayb (AS)',
    title: 'The Eloquent Preacher of Madyan',
    description: 'Stand in the bustling trade markets of Madyan, defending economic justice and honest scales against greedy elites.',
    icon: '⚖️',
    themeColor: 'amber',
    era: 'patriarchs',
    keyLessons: [
        'Faith without honesty in business, weights, and public dealings is hollow.',
        'True worship of Allah governs the marketplace just as strictly as it governs the prayer mat.',
        'A believer speaks truth clearly regardless of social pressure or threats of exile.',
        'What Allah leaves behind that is lawful (halal) always surpasses unlawful gain.'
    ],
    scenes: [
        {
            id: 'start',
            title: 'The Crossroads of Trade',
            text: 'Nestled along major caravan routes, Madyan prospered with green orchards and wealthy markets. Yet behind polite smiles lay systematic injustice: merchants clipped coins, tilted measuring scales when selling, demanded extra when buying, and blocked roads to intimidate travelers. Shu\'ayb (AS) stepped forward with crystal-clear eloquence to confront them.',
            themeColor: 'amber',
            imageHint: '⚖️',
            quranRef: 'Surah Hud 11:84',
            moralLesson: 'Civic fairness and honest trade are core pillars of living faith, not optional social manners.',
            choices: [
                {
                    text: 'Call people first to worship Allah alone, then demand fair weights and honest measures.',
                    nextSceneId: 'scales',
                    wisdomAdded: 4,
                    feedback: 'Shu\'ayb linked pure Monotheism directly to everyday fairness in the market.'
                },
                {
                    text: 'Avoid speaking about trade practices so wealthy merchants might still attend gatherings.',
                    nextSceneId: 'scales',
                    wisdomAdded: 0,
                    feedback: 'Silencing moral correction to keep powerful patrons pleased undermines prophetic reform.'
                }
            ]
        },
        {
            id: 'scales',
            title: 'The Tilted Balance',
            text: 'In the crowded bazaar, Shu\'ayb raised his voice over the clatter of grain sacks: "Give full measure and do not be of those who cause loss! Weigh with an even balance, and do not defraud people of their rightful dues!" Shopkeepers froze as buyers looked intently at the rigged iron weights.',
            themeColor: 'orange',
            imageHint: '🪙',
            quranRef: 'Surah Al-A\'raf 7:85',
            moralLesson: 'Shaving away someone else\'s right—even by a grain or penny—corrupts societal trust.',
            choices: [
                {
                    text: 'Proclaim boldly: "What remains with Allah is far better for you if you are true believers!"',
                    nextSceneId: 'mockery',
                    wisdomAdded: 4,
                    feedback: 'Modest halal provision blessed by Allah outlasts mountains of dishonest profit.'
                },
                {
                    text: 'Dismiss small discrepancies in weight as unavoidable market habits.',
                    nextSceneId: 'mockery',
                    wisdomAdded: 0,
                    feedback: 'Normalizing small dishonesty breeds systemic oppression.'
                }
            ]
        },
        {
            id: 'mockery',
            title: 'Prayer vs. Profit',
            text: 'Irritated by declining illicit gains, the elders sneered: "O Shu\'ayb! Does your prayer command you that we abandon what our fathers worshipped—or stop doing whatever we please with our own wealth?" They mocked his integrity, falsely claiming religion had no right to question commerce.',
            themeColor: 'slate',
            imageHint: '🗣️',
            quranRef: 'Surah Hud 11:87-88',
            moralLesson: 'Faith is meant to purify how we earn and spend wealth, never stay locked behind private doors.',
            choices: [
                {
                    text: 'Reply gently: "I only desire reform as much as I am able, and my success is solely through Allah."',
                    nextSceneId: 'threat',
                    wisdomAdded: 5,
                    feedback: 'Shu\'ayb\'s gentle composure alongside firm principles earned him the title Khatib al-Anbiya (The Orator of the Prophets).'
                },
                {
                    text: 'Snap back with anger and abandon persuasion altogether.',
                    nextSceneId: 'threat',
                    wisdomAdded: 1,
                    feedback: 'Even amid fierce ridicule, prophetic eloquence stays dignified and clear.'
                }
            ]
        },
        {
            id: 'threat',
            title: 'Threats of Exile',
            text: 'Refusing reform, the arrogant chieftains issued an ultimatum: "O Shu\'ayb, we will surely expel you and those who believe with you from our town unless you return to our way!" They threatened social ruin and stone stoning, counting only his family ties as restraint.',
            themeColor: 'red',
            imageHint: '🚪',
            quranRef: 'Surah Al-A\'raf 7:88-89',
            moralLesson: 'Conviction refuses to trade eternal truth for temporary safety or social belonging.',
            choices: [
                {
                    text: 'Declare: "Upon Allah we have relied. Our Lord, decide between us and our people in truth!"',
                    nextSceneId: 'finish',
                    wisdomAdded: 4,
                    feedback: 'When persuasive mercy meets hard hearts, the final verdict is entrusted to the All-Just.'
                },
                {
                    text: 'Quietly comply with market customs to avoid expulsion from your ancestral home.',
                    nextSceneId: 'finish',
                    wisdomAdded: 0,
                    feedback: 'Compromising truth for comfort erases the very message entrusted to a Prophet.'
                }
            ]
        },
        {
            id: 'finish',
            title: 'The Day of the Shadowing Cloud',
            text: 'Scorching, suffocating heat descended upon Madyan for seven days until a dark cloud drifted overhead. Thinking it brought cool shade, the townsfolk gathered beneath it—only for sparks of fire, a shattering tremor, and a mighty blast to seize them. Shu\'ayb and the believers stepped free, proving forever that societies built on exploitation cannot endure.',
            themeColor: 'indigo',
            imageHint: '🌩️',
            quranRef: 'Surah Ash-Shu\'ara 26:189',
            moralLesson: 'Lasting prosperity grows from fairness, restraint, and reverence for Allah\'s bounds.',
            choices: []
        }
    ]
};

export const DAWUD_JOURNEY: Journey = {
    id: 'dawud',
    prophetName: 'Dawud (AS)',
    title: 'The Prophet-King & Sweet Voice of Zabur',
    description: 'Witness a young shepherd step against towering tyranny, harmonize mountains in praise, and govern a mighty kingdom with humility.',
    icon: '🛡️',
    themeColor: 'indigo',
    era: 'kingdoms',
    keyLessons: [
        'Courage springs from certainty in Allah, not armor or numbers.',
        'True sovereignty is balanced by repentance, self-reflection, and prompt humility.',
        'Worldly skill and leadership reach perfection when married to gratitude (Shukr).',
        'A heart softened by remembrance draws even creation into harmonious praise.'
    ],
    scenes: [
        {
            id: 'start',
            title: 'Valley of the Giant',
            text: 'Across the battlefield stood Jalut (Goliath), clad in gleaming bronze armor, roaring challenges across the valley as the ranks of Bani Israel trembled under King Talut. Stepping out with only a simple shepherd\'s sling and five smooth stones, young Dawud walked calmly toward the towering champion.',
            themeColor: 'red',
            imageHint: '🪨',
            quranRef: 'Surah Al-Baqarah 2:249-251',
            moralLesson: 'How often a small, steadfast force overcomes a massive host by Allah\'s permission.',
            choices: [
                {
                    text: 'Trust Allah\'s aid, sling true, and strike the giant without flinching.',
                    nextSceneId: 'psalms',
                    wisdomAdded: 5,
                    feedback: 'With one decisive stone, tyranny collapsed, and Allah granted Dawud both kingship and wisdom.'
                },
                {
                    text: 'Wait safely behind the front lines until seasoned champions step out.',
                    nextSceneId: 'psalms',
                    wisdomAdded: 0,
                    feedback: 'History turns when faith acts while others hesitate.'
                }
            ]
        },
        {
            id: 'psalms',
            title: 'Symphony of the Mountains',
            text: 'Elevated as both king and Prophet, Dawud received the sacred Zabur (Psalms). Whenever he recited Allah\'s praises at dawn and dusk, his voice carried such aching beauty that towering mountains echoed his hymns in harmony and flocks of birds wheeled down to join in glorification.',
            themeColor: 'emerald',
            imageHint: '🕊️',
            quranRef: 'Surah Saba 34:10',
            moralLesson: 'Sincere worship resonates across creation when the heart remembers Allah deeply.',
            choices: [
                {
                    text: 'Dedicate mornings and evenings to humble remembrance despite royal duties.',
                    nextSceneId: 'iron',
                    wisdomAdded: 4,
                    feedback: 'Busy leadership never crowded out his quiet hours of devotion.'
                },
                {
                    text: 'Pause devotional hymns to focus solely on court administration.',
                    nextSceneId: 'iron',
                    wisdomAdded: 1,
                    feedback: 'Spiritual nourishment is what keeps governance just and merciful.'
                }
            ]
        },
        {
            id: 'iron',
            title: 'Iron Like Soft Wax',
            text: 'Although treasures filled his palace, Dawud refused to live lazily off state coffers. Allah miraculously softened solid iron in his bare hands without fire or hammer, enabling him to weave flexible, protective coats of chainmail and eat strictly from the honest labor of his own hands.',
            themeColor: 'slate',
            imageHint: '⛓️',
            quranRef: 'Surah Al-Anbiya 21:80',
            moralLesson: 'Dignity shines brightest when even kings honor honest manual work and avoid entitlement.',
            choices: [
                {
                    text: 'Craft armor with skill and earn your own daily sustenance with gratitude.',
                    nextSceneId: 'judgment',
                    wisdomAdded: 4,
                    feedback: 'The Prophet Muhammad (SAW) praised Dawud as eating from the work of his own hands.'
                },
                {
                    text: 'Leave crafts to servants and rely exclusively on royal taxes.',
                    nextSceneId: 'judgment',
                    wisdomAdded: 0,
                    feedback: 'Self-reliance protects a leader\'s heart from arrogance and waste.'
                }
            ]
        },
        {
            id: 'judgment',
            title: 'Two Disputants at the Sanctuary',
            text: 'While Dawud prayed inside his private chamber, two men suddenly climbed over the sanctuary wall, startling him. Presenting a dispute of ninety-nine ewes against one single ewe, they asked him to judge. Hearing only the first speaker\'s claim, Dawud ruled hastily—then caught himself realizing this was a mirror testing his own haste.',
            themeColor: 'amber',
            imageHint: '⚖️',
            quranRef: 'Surah Sad 38:21-25',
            moralLesson: 'A wise judge hears every side thoroughly and bows instantly in repentance when corrected.',
            choices: [
                {
                    text: 'Fall immediately into prostration, seeking Allah\'s forgiveness with a humbled heart.',
                    nextSceneId: 'finish',
                    wisdomAdded: 5,
                    feedback: 'His swift repentance transformed a slip into one of the Quran\'s noblest models of humility.'
                },
                {
                    text: 'Defend the hasty ruling to protect royal authority in front of visitors.',
                    nextSceneId: 'finish',
                    wisdomAdded: 0,
                    feedback: 'Defending an error damages justice; admitting a mistake elevates integrity.'
                }
            ]
        },
        {
            id: 'finish',
            title: 'A Household of Gratitude',
            text: 'Allah declared: "Work, O family of Dawud, in gratitude!" Fasting every alternate day and rising deep in the night for prayer, Dawud (AS) left behind a thriving moral kingdom inherited by his wise son Sulayman (AS)—proving that power and piety can walk hand in hand.',
            themeColor: 'indigo',
            imageHint: '👑',
            quranRef: 'Surah Saba 34:13',
            moralLesson: 'True gratitude expresses itself through righteous action, discipline, and just service.',
            choices: []
        }
    ]
};

export const YUNUS_JOURNEY: Journey = {
    id: 'yunus',
    prophetName: 'Yunus (AS)',
    title: 'Prophet in the Depths',
    description: 'Follow Yunus (AS) from impatient departure in Ninawa into the crushing darkness of the sea—where one timeless prayer opened the gates of mercy.',
    icon: '🐋',
    themeColor: 'blue',
    era: 'kingdoms',
    keyLessons: [
        'Remain steadfast at your post until Allah Himself gives permission to leave.',
        'True repentance begins with acknowledging one\'s own fault without making excuses.',
        'No situation—even three layers of darkness—lies beyond Allah\'s hearing and rescue.',
        'Sincere collective repentance can avert even an imminent worldly punishment.'
    ],
    scenes: [
        {
            id: 'start',
            title: 'The Proud City of Ninawa',
            text: 'Sent to over a hundred thousand prosperous inhabitants in Ninawa along the Tigris, Yunus (AS) called relentlessly against idol worship and heedlessness. Yet season after season, pride hardened their ears, leaving his patient heart aching under mocking rejection.',
            themeColor: 'slate',
            imageHint: '🏙️',
            quranRef: 'Surah As-Saffat 37:139',
            moralLesson: 'Results belong entirely to Allah; a messenger\'s role is faithful endurance.',
            choices: [
                {
                    text: 'Continue advising patiently while awaiting Allah\'s clear directive.',
                    nextSceneId: 'departure',
                    wisdomAdded: 3,
                    feedback: 'Staying steady when no visible progress appears is one of the hardest tests of faith.'
                },
                {
                    text: 'Warn them of coming punishment and walk away on your own impulse.',
                    nextSceneId: 'departure',
                    wisdomAdded: 1,
                    feedback: 'Even a noble Prophet can act hastily under heavy pressure—teaching us humility.'
                }
            ]
        },
        {
            id: 'departure',
            title: 'Leaving Before Permission',
            text: 'Convinced Ninawa would never turn back, Yunus (AS) left the city in frustration before receiving explicit divine permission to depart. Ironically, shortly after he walked away and warning signs darkened the sky, the entire population of Ninawa fell into weeping repentance—and Allah lifted their doom.',
            themeColor: 'amber',
            imageHint: '🌅',
            quranRef: 'Surah Al-Anbiya 21:87',
            moralLesson: 'Never despair of people turning back to Allah, for mercy often blooms moments after we step away.',
            choices: [
                {
                    text: 'Realize that stepping away before Allah\'s command brings deep spiritual weight.',
                    nextSceneId: 'ship',
                    wisdomAdded: 3
                }
            ]
        },
        {
            id: 'ship',
            title: 'Storm & Cast Lots',
            text: 'Boarding an overloaded merchant ship on open waters, Yunus sailed into a sudden, furious tempest. Waves towered like dark walls as terrified sailors lightened cargo and drew lots to see who among them bore ill fortune and must leap overboard. Three times running, the lot fell squarely upon Yunus.',
            themeColor: 'blue',
            imageHint: '⛵',
            quranRef: 'Surah As-Saffat 37:140-142',
            moralLesson: 'Running from an unfinished duty never brings peace; circumstances soon turn us back toward accountability.',
            choices: [
                {
                    text: 'Accept accountability and leap into the raging sea rather than endanger innocent travelers.',
                    nextSceneId: 'darkness',
                    wisdomAdded: 4,
                    feedback: 'As he struck the churning waves, a massive whale swallowed him whole without breaking a single bone.'
                },
                {
                    text: 'Demand a fourth draw to dispute the clear pattern.',
                    nextSceneId: 'darkness',
                    wisdomAdded: 0,
                    feedback: 'He himself stepped forward courageously, recognizing Allah\'s gentle correction.'
                }
            ]
        },
        {
            id: 'darkness',
            title: 'Three Layers of Darkness',
            text: 'Inside the belly of the whale, plunged beneath the crushing blackness of the deep ocean under a pitch-black night sky, Yunus (AS) awoke—unharmed, breathing, and utterly humbled. In those three suffocating darknesses, he heard sea creatures glorifying their Lord and whispered the immortal prayer of rescue.',
            themeColor: 'indigo',
            imageHint: '🐋',
            quranRef: 'Surah Al-Anbiya 21:87-88',
            moralLesson: 'La ilaha illa Anta Subhanaka inni kuntu minaz-zalimin: glorify Allah, admit fault, and hope awakens.',
            choices: [
                {
                    text: 'Cry out: "There is no deity except You; exalted are You! Indeed, I have been of the wrongdoers."',
                    nextSceneId: 'finish',
                    wisdomAdded: 6,
                    feedback: 'Had he not been among those who glorify Allah, he would have remained in its belly until the Day of Resurrection.'
                },
                {
                    text: 'Blame the stubbornness of Ninawa for landing you in the depths.',
                    nextSceneId: 'finish',
                    wisdomAdded: 0,
                    feedback: 'Rescue arrived specifically because he owned his lapse and glorified Allah unconditionally.'
                }
            ]
        },
        {
            id: 'finish',
            title: 'Return to a Redeemed City',
            text: 'The great whale surfaced near an empty shore and gently released Yunus onto the sand, where Allah caused a broad-leafed gourd vine (yaqtin) to shelter and heal his frail body. Returning to Ninawa, he found over a hundred thousand joyful believers awaiting him—an eternal proof that "so We rescue the believers."',
            themeColor: 'emerald',
            imageHint: '🌿',
            quranRef: 'Surah As-Saffat 37:145-148',
            moralLesson: 'Failure is never final when followed by sincere confession and renewed return to purpose.',
            choices: []
        }
    ]
};

export const ZAKARIYYA_JOURNEY: Journey = {
    id: 'zakariyya',
    prophetName: 'Zakariyya (AS)',
    title: 'The Quiet Prayer in Old Age',
    description: 'Enter the sacred sanctuary beside Zakariyya (AS), whose hushed whisper in frail old age moved the heavens to answer the impossible.',
    icon: '🕯️',
    themeColor: 'cyan',
    era: 'kingdoms',
    keyLessons: [
        'Witnessing Allah\'s miracles for others should spark immediate, hopeful du\'a for yourself.',
        'Quiet sincerity in private prayer carries deeper weight than loud display.',
        'When human biology says "too late", Al-Wahhab creates new paths without limits.',
        'Haste in righteous deeds (musara\'ah) draws Allah\'s swift response.'
    ],
    scenes: [
        {
            id: 'start',
            title: 'Custodian of the Sanctuary',
            text: 'Gray-haired and deeply respected as the elder priest of Bayt al-Maqdis, Zakariyya (AS) assumed devoted guardianship of young Maryam (AS), dedicating a tranquil private chamber (mihrab) for her constant worship and safety amidst a turbulent world.',
            themeColor: 'slate',
            imageHint: '🏛️',
            quranRef: 'Surah Ali \'Imran 3:37',
            moralLesson: 'Protecting and nurturing pure devotion in the next generation is a sacred trust.',
            choices: [
                {
                    text: 'Guard her sanctuary attentively and honor the trust placed in your care.',
                    nextSceneId: 'provision',
                    wisdomAdded: 3
                },
                {
                    text: 'Leave her spiritual upbringing purely to temple routines.',
                    nextSceneId: 'provision',
                    wisdomAdded: 0,
                    feedback: 'Faithful mentorship requires active care, watchful protection, and gentle warmth.'
                }
            ]
        },
        {
            id: 'provision',
            title: 'Summer Fruit in Winter',
            text: 'Every time Zakariyya stepped into Maryam\'s locked sanctuary, he stopped in astonishment: fresh summer fruits sat beside her in the dead of winter, and crisp winter harvests in midsummer! "O Maryam, from where does this come to you?" he asked. Calmly she answered: "It is from Allah; indeed, Allah provides for whom He wills without account."',
            themeColor: 'emerald',
            imageHint: '🍇',
            quranRef: 'Surah Ali \'Imran 3:37-38',
            moralLesson: 'Seeing Allah bless another person should kindle hope—never envy—that the same Sustainer hears us.',
            choices: [
                {
                    text: 'Let this miracle awaken fresh hope: the One who defies seasons can surely bless an elderly home.',
                    nextSceneId: 'mihrab',
                    wisdomAdded: 5,
                    feedback: 'Right there inside the sanctuary, hope bloomed inside Zakariyya\'s aging heart.'
                },
                {
                    text: 'Conclude quietly that extraordinary miracles are reserved only for exceptional youth.',
                    nextSceneId: 'mihrab',
                    wisdomAdded: 0,
                    feedback: 'Allah\'s generosity knows no age ceiling or narrow boundary.'
                }
            ]
        },
        {
            id: 'mihrab',
            title: 'A Whisper from Brittle Bones',
            text: 'Wait until the sanctuary emptied; then Zakariyya lifted trembling hands in a hushed, private whisper. "My Lord, my bones have weakened and my head sparkles with gray hair—yet never have I been disappointed in my prayer to You! Grant me from Yourself an heir who preserves the legacy of faith."',
            themeColor: 'indigo',
            imageHint: '🕯️',
            quranRef: 'Surah Maryam 19:2-6',
            moralLesson: 'Honest vulnerability paired with total confidence—never despairing of past prayers—defines living du\'a.',
            choices: [
                {
                    text: 'Pray softly in absolute sincerity: "My Lord, leave me not alone; You are the Best of inheritors."',
                    nextSceneId: 'tidings',
                    wisdomAdded: 5,
                    feedback: 'Even in his late nineties, Zakariyya feared not loneliness—he longed for faith to endure after him.'
                },
                {
                    text: 'Keep the longing buried inside out of embarrassment at your advanced age.',
                    nextSceneId: 'tidings',
                    wisdomAdded: 0,
                    feedback: 'Never censor a noble prayer because circumstances look biologically closed.'
                }
            ]
        },
        {
            id: 'tidings',
            title: 'Three Days of Pure Remembrance',
            text: 'While he stood praying in the sanctuary, angels called out with astonishing glad tidings: Allah would grant him a pure, noble son named Yahya—never named before—confirming a Word from Allah! Overwhelmed with awe, Zakariyya asked for a visible sign. Allah sealed his speech for three days and nights except in sacred gestures of praise.',
            themeColor: 'cyan',
            imageHint: '✨',
            quranRef: 'Surah Ali \'Imran 3:39-41',
            moralLesson: 'When speech pauses in gratitude, remembrance fills every silent breath.',
            choices: [
                {
                    text: 'Spend those three silent days gesturing to your people to glorify Allah morning and evening.',
                    nextSceneId: 'finish',
                    wisdomAdded: 4,
                    feedback: 'Even without voice, his heart led an entire community into constant dhikr.'
                },
                {
                    text: 'Withdraw silently from the sanctuary until speech returns.',
                    nextSceneId: 'finish',
                    wisdomAdded: 1,
                    feedback: 'He immediately shared the spiritual joy by signaling others toward prayer.'
                }
            ]
        },
        {
            id: 'finish',
            title: 'The Household of Swift Righteousness',
            text: 'Soon Zakariyya and his barren wife welcomed blessed Yahya (AS), growing into a noble Prophet known for tender compassion, purity, and fearless truth. Allah immortalized their family with a timeless praise: "Indeed, they used to hasten to good deeds and supplicate Us in hope and awe, and they were humbly submissive to Us."',
            themeColor: 'emerald',
            imageHint: '🌿',
            quranRef: 'Surah Al-Anbiya 21:89-90',
            moralLesson: 'Hasten toward good, alternate between hopeful love and reverent awe, and no prayer is ever lost.',
            choices: []
        }
    ]
};
