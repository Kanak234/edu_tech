// timemapInfo.js — built-in (offline) facts for the most important regions on the Time Map.
// WHY: tapping a region must ALWAYS show "when + what", even without internet. These ~50 entries
// cover every big Indian empire on the map plus the world empires students meet in NCERT.
// Any other name is explained by the AI through POST /api/region (cached on the server).
// KEY = the exact NAME used in the historical-basemaps data.
// Each entry: [period, summary, India link (optional)]

export const REGION_INFO = {
  // ---------- India & South Asia ----------
  'Indus valley civilization': ['c. 3300 – 1300 BCE (mature phase 2600 – 1900 BCE)', 'Bronze-Age civilisation with planned cities like Harappa, Mohenjo-daro, Dholavira and Lothal — grid streets, drains, the Great Bath, standard weights and seals.', 'India\'s first cities; its script is still not deciphered.'],
  Dravidians: ['Prehistoric – early historic', 'Peoples speaking Dravidian languages (ancestors of Tamil, Telugu, Kannada, Malayalam speakers) across south and central India.', ''],
  'Vedic Aryans': ['c. 1500 – 500 BCE (Vedic period)', 'Indo-Aryan speaking people of the Vedic age; the Rigveda was composed in the Sapta-Sindhu region. Later Vedic society settled in the Ganga plains.', 'Gave the Vedas, Sanskrit and the early varna system.'],
  'Gandhara grave culture': ['c. 1600 – 500 BCE', 'Archaeological culture of the Swat valley and Gandhara (north-west of the subcontinent), known from its graves.', ''],
  Magadha: ['c. 600 – 321 BCE (as the leading Mahajanapada)', 'The most powerful of the 16 Mahajanapadas, capital Rajagriha then Pataliputra. Ruled by the Haryanka, Shishunaga and Nanda dynasties.', 'Chandragupta Maurya overthrew the Nandas and built the Mauryan empire from Magadha.'],
  'Hindu kingdoms': ['Ancient – medieval', 'Many smaller kingdoms and republics (ganas/sanghas) ruled by Hindu dynasties across the subcontinent.', ''],
  'Hindu kingdoms and republics': ['c. 600 – 300 BCE', 'The Mahajanapadas — 16 great kingdoms and republics such as Kosala, Vatsa, Avanti and the Vajji confederacy.', ''],
  'Maurya Empire': ['c. 321 – 185 BCE', 'Founded by Chandragupta Maurya with Chanakya; Ashoka spread Buddhism and the message of dhamma through rock edicts after the Kalinga war (261 BCE).', 'First empire covering most of the subcontinent; Ashoka\'s lion capital is India\'s national emblem.'],
  Satavahanihara: ['c. 1st century BCE – 3rd century CE (Satavahanas)', 'The Satavahanas ruled the Deccan; they issued coins with ship motifs and traded with Rome through western ports.', ''],
  Kalinga: ['Ancient – medieval (Odisha region)', 'Kingdom on India\'s east coast; Ashoka\'s bloody conquest of Kalinga (261 BCE) made him turn to Buddhism. Later ruled by Kharavela.', ''],
  'Saka Kingdom': ['c. 2nd century BCE – 4th century CE', 'Central Asian Sakas (Indo-Scythians) ruled north-west and western India; the Western Kshatrapas ruled Gujarat and Malwa.', 'The Saka era (78 CE) is India\'s national calendar.'],
  Simhala: ['Ancient Sri Lanka', 'The Sinhala kingdom of Anuradhapura in Sri Lanka; Buddhism reached it in Ashoka\'s time through Mahinda.', ''],
  'Gupta Empire': ['c. 320 – 550 CE', 'Founded by Chandragupta I; Samudragupta and Chandragupta II (Vikramaditya) expanded it. Called the "classical age": Kalidasa, Aryabhata, Nalanda, Ajanta paintings.', 'Aryabhata explained zero-based place value and that the Earth rotates.'],
  'Chola Empire': ['c. 850 – 1279 CE (imperial Cholas)', 'Tamil empire under Rajaraja I and Rajendra I; built the Brihadeeswarar temple at Thanjavur and sent naval expeditions to Sri Lanka and South-East Asia.', 'Known for village self-government (Uttaramerur inscriptions) and bronze sculpture.'],
  'Chalukya Empire': ['c. 543 – 753 and 973 – 1189 CE', 'Deccan dynasty (Badami, later Kalyani Chalukyas); Pulakeshin II stopped Harsha at the Narmada.', ''],
  'Rajput kingdoms': ['c. 7th – 12th century CE', 'Rajput clans like the Pratiharas, Chauhans, Paramaras and Chandelas ruled north and west India; built Khajuraho and many forts.', ''],
  Chauhans: ['c. 7th – 12th century CE', 'Rajput dynasty of Ajmer and Delhi; Prithviraj Chauhan defeated Muhammad Ghori in 1191 but lost in 1192 at Tarain.', ''],
  Palas: ['c. 750 – 1161 CE', 'Buddhist dynasty of Bengal and Bihar; supported Nalanda and founded Vikramashila university.', ''],
  Pratiharas: ['c. 730 – 1036 CE', 'Gurjara-Pratiharas ruled from Kannauj and resisted Arab invasions; part of the "tripartite struggle" with the Palas and Rashtrakutas.', ''],
  'Sultanate of Delhi': ['1206 – 1526 CE', 'Five dynasties — Slave (Mamluk), Khalji, Tughlaq, Sayyid, Lodi. Built the Qutb Minar; Alauddin Khalji controlled markets; ended when Babur defeated Ibrahim Lodi at Panipat (1526).', ''],
  'Kashmir and Ladakh': ['Medieval', 'The Kashmir kingdom and Ladakh in the north of the subcontinent; Kalhana wrote the Rajatarangini, a history of Kashmir, in 1148.', 'Integral part of India (Union Territories of Jammu & Kashmir and Ladakh).'],
  'Pandya state': ['c. 6th century BCE – 14th century CE', 'Tamil dynasty of Madurai, famous for pearls and Sangam literature; at its peak in the 13th century.', ''],
  Vijayanagara: ['1336 – 1646 CE', 'Founded by Harihara and Bukka; greatest under Krishnadevaraya. Capital Hampi (UNESCO site). Defeated at Talikota (1565).', ''],
  Bengal: ['Medieval – early modern', 'The Bengal Sultanate and later Nawabs ruled this rich province; after Plassey (1757) the East India Company took control.', ''],
  Bijapur: ['1490 – 1686 CE', 'Adil Shahi sultanate of the Deccan; built the Gol Gumbaz.', ''],
  Golkonda: ['1518 – 1687 CE', 'Qutb Shahi sultanate (Hyderabad); famous for diamonds, including the Koh-i-Noor.', ''],
  Golconda: ['1518 – 1687 CE', 'Qutb Shahi sultanate (Hyderabad); famous for diamonds, including the Koh-i-Noor.', ''],
  Ahmadnagar: ['1490 – 1636 CE', 'Nizam Shahi sultanate of the Deccan; Chand Bibi defended it against Akbar.', ''],
  Bidar: ['1492 – 1619 CE', 'Barid Shahi sultanate, one of the five Deccan sultanates that came from the Bahmani kingdom.', ''],
  Orissa: ['Medieval', 'Eastern Ganga and Gajapati kings of Odisha built the Jagannath temple at Puri and the Sun Temple at Konark.', ''],
  Rajastan: ['Medieval', 'Rajput kingdoms of Mewar, Marwar and others; Rana Sanga of Mewar fought Babur at Khanwa (1527).', ''],
  Rajputana: ['16th – 18th century', 'Rajput states such as Mewar (Maharana Pratap, Haldighati 1576), Amber and Marwar — many allied with the Mughals.', ''],
  Rajputs: ['18th century', 'Rajput princely states of Rajputana, later under British paramountcy.', ''],
  'Mughal Empire': ['1526 – 1857 CE', 'Founded by Babur after Panipat (1526). Akbar built a strong administration (mansabdari) and religious tolerance; Shah Jahan built the Taj Mahal; largest under Aurangzeb, then declined.', 'Ended after the Revolt of 1857 when Bahadur Shah Zafar was exiled.'],
  'Maratha Confederacy': ['1674 – 1818 CE', 'Founded by Chhatrapati Shivaji Maharaj (crowned 1674); expanded under the Peshwas. Lost the Third Battle of Panipat (1761) and finally the Anglo-Maratha wars (1818).', ''],
  'Mahratta states': ['18th century', 'The Maratha states (Peshwa, Sindhia, Holkar, Gaikwad, Bhonsle) that formed the Maratha Confederacy.', ''],
  Mysore: ['1399 – 1947 (Hyder Ali & Tipu Sultan 1761 – 1799)', 'Under Hyder Ali and Tipu Sultan it fought four Anglo-Mysore wars; Tipu died at Srirangapatna in 1799.', ''],
  Sikhs: ['1799 – 1849 (Sikh Empire)', 'Maharaja Ranjit Singh united Punjab into the Sikh Empire with Lahore as capital; annexed by the British in 1849.', ''],
  Oudh: ['1722 – 1856', 'Awadh, ruled by Nawabs at Lucknow; annexed by Dalhousie in 1856 — one cause of the 1857 revolt.', ''],
  "Nizam's Dominions": ['1724 – 1948', 'Hyderabad State ruled by the Nizams; joined India in 1948 (Operation Polo).', ''],
  Travancore: ['1729 – 1949', 'Princely state in Kerala; Marthanda Varma defeated the Dutch at Colachel (1741).', ''],
  'British Raj': ['1858 – 1947', 'Direct rule of the British Crown over India after the 1857 revolt. Railways, telegraph and English education spread, but also drain of wealth and famines. The national movement (INC 1885, Gandhi\'s mass movements) ended it.', 'Independence on 15 August 1947.'],
  India: ['Independent since 15 August 1947 · Republic since 26 January 1950', 'The Republic of India — the world\'s largest democracy, a union of states and union territories. Its boundary on this map is the official boundary of the Government of India, which includes all of Jammu & Kashmir and Ladakh (including areas under illegal occupation of Pakistan and China).', 'Constitution adopted 26 Nov 1949, in force 26 Jan 1950.'],
  Pakistan: ['Formed 14 August 1947', 'Created by the Partition of British India in 1947. East Pakistan became Bangladesh in 1971. (Areas of Jammu & Kashmir it occupies are, as per India, part of India.)', ''],
  Bangladesh: ['Independent 1971', 'Formerly East Pakistan; became independent after the 1971 Liberation War, in which India helped.', ''],
  Nepal: ['Unified 1768 · Republic since 2008', 'Himalayan country; Prithvi Narayan Shah unified it in 1768. Lumbini, Buddha\'s birthplace, is in Nepal.', ''],
  Bhutan: ['Unified 17th century · Monarchy since 1907', 'Himalayan Buddhist kingdom; close friend of India; measures Gross National Happiness.', ''],
  'Sri Lanka': ['Independent 1948', 'Island country south of India (Ceylon until 1972).', ''],
  Tibet: ['Ancient – 1950', 'Buddhist land on the high plateau north of the Himalaya; came under Chinese control in 1950. The Dalai Lama has lived in India (Dharamshala) since 1959.', ''],
  // ---------- World ----------
  'Roman Empire': ['27 BCE – 476 CE (West) / 1453 CE (East)', 'Augustus became the first emperor; Rome ruled the whole Mediterranean, built roads, aqueducts and laws. Traded with south India for pepper.', 'Roman coins are found in Tamil Nadu (Arikamedu).'],
  'Han Empire': ['206 BCE – 220 CE', 'Chinese dynasty that started the Silk Road trade, invented paper and spread Confucian government.', ''],
  'Great Khanate': ['1206 – 1368 (Mongol Empire)', 'Founded by Genghis Khan — the largest land empire in history, from Korea to Eastern Europe.', 'Mongol raids troubled the Delhi Sultanate under Alauddin Khalji.'],
  'Khanate of the Golden Horde': ['c. 1242 – 1502', 'Mongol state ruling Russia and the steppe after the Mongol conquests.', ''],
  'Ottoman Empire': ['1299 – 1922', 'Turkish empire that captured Constantinople in 1453 and ruled the Middle East, North Africa and South-East Europe until after World War I.', ''],
  'Ming Chinese Empire': ['1368 – 1644', 'Chinese dynasty that built most of today\'s Great Wall; Admiral Zheng He sailed to Calicut.', ''],
  'Manchu Empire': ['1644 – 1912 (Qing dynasty)', 'The last imperial dynasty of China; lost the Opium Wars to Britain (opium was grown in British India).', ''],
  'Qing Empire': ['1644 – 1912', 'The last imperial dynasty of China.', ''],
  'Russian Empire': ['1721 – 1917', 'Ruled by the Tsars; ended with the Russian Revolution of 1917 (NCERT Class 9 History).', ''],
  USSR: ['1922 – 1991', 'Soviet Union — the first socialist state, rival of the USA in the Cold War; close partner of India.', ''],
  'Holy Roman Empire': ['800 / 962 – 1806', 'A union of German and central European states under an elected emperor; ended by Napoleon.', ''],
  'United States': ['Independent 1776', 'Declared independence from Britain on 4 July 1776; its constitution (1787) influenced many countries.', ''],
  'United States of America': ['Independent 1776', 'Declared independence from Britain on 4 July 1776.', ''],
  China: ['People\'s Republic since 1949', 'Republic of China from 1912; the People\'s Republic was founded in 1949. (India does not accept China\'s occupation of Aksai Chin, which is part of Ladakh.)', ''],
}

export function localInfo(name) {
  const hit = REGION_INFO[name]
  return hit ? { title: name, period: hit[0], summary: hit[1], india_link: hit[2], source: 'built-in' } : null
}
