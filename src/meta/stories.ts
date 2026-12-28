import type { FighterId } from '../sim/types';
import type { PlaceId } from './places';
import { duelReady, owns, winsTo, type Save } from './save';

/**
 * A story for every character. The history is real; only the fight is invented, as an argument between ideas.
 * Facts here must be true, and legends must say that they are legends. Nobody is given a line they never said.
 */
export interface Chapter {
  title: string; year: string; foe: FighterId; place: PlaceId;
  /** told in front of the arena before the fight, one card each, and once more after a win */
  before: string[]; after: string;
}
export interface Story { title: string; intro: string; chapters: Chapter[]; end: string }
const ch = (title: string, year: string, foe: FighterId, place: PlaceId, before: string[], after: string): Chapter => ({ title, year, foe, place, before, after });

export const STORIES: Record<FighterId, Story> = {
  gupta: {
    title: 'The Dev and the Twelve', intro: 'A developer with one hand in his pocket sets out to win over the greatest minds in history. Every duel won brings one of them to his side.',
    chapters: [
      ch('A matter of time', 'Bern, 1905', 'einstein', 'einstein', ['Gupta Ji starts his journey at a railway station in Bern. A young patent clerk is waiting there. He has just shown that time does not run the same for everybody.', 'Einstein will join, but only if somebody can out-argue him.'], 'Einstein puts his pipe away and picks up his coat. He says there is an Englishman who will not like this at all.'),
      ch('The man under the tree', 'Woolsthorpe, 1666', 'newton', 'newton', ['Einstein changed what gravity means. Newton was the one who first put it in numbers, and he does not share credit easily.', 'He has heard who Gupta Ji is travelling with, and he is not pleased.'], 'Newton joins, on one condition: nobody mentions Leibniz.'),
      ch('The leaning tower', 'Pisa, 1589', 'galileo', 'galileo', ['Newton’s first law grew out of an idea of Galileo’s: a moving thing keeps moving unless something stops it.', 'In Pisa, Galileo wants to see whether that is also true of Gupta Ji.'], 'Galileo was told to stop asking questions. He is glad to meet somebody who never could either.'),
      ch('The Earth that turns', 'Kusumapura, 499', 'aryabhata', 'aryabhata', ['A thousand years before Galileo, a young man in India wrote that the stars only seem to move, because the Earth is turning.', 'Aryabhata was 23 when he finished his book. He is used to being doubted.'], 'Aryabhata joins the journey. His numbers have been part of it all along.'),
      ch('The blue question', 'Mediterranean Sea, 1921', 'raman', 'raman', ['On the deck of a ship, a professor from Calcutta looks at the sea and asks why it is blue.', 'Everybody else is content with the usual answer. Raman is not, and he does not let people pass who are.'], 'Raman comes along. He brings the pocket spectroscope with which he checked the sea.'),
      ch('A problem for a friend', 'Ujjain, 1150', 'bhaskara', 'bhaskara', ['Six centuries after Aryabhata, Bhaskaracharya wrote mathematics as poems, with bees, swans and arrows in them.', 'He has a small problem for the visitor, and he starts counting.'], 'Bhaskaracharya closes his book and joins. The next problem, he says, can be solved on the way.'),
      ch('A place to stand', 'Syracuse, 213 BC', 'archimedes', 'archimedes', ['Roman ships lie outside the harbour. For two years the machines of one old man have kept them there.', 'Archimedes does not like to be interrupted while he is drawing.'], 'Archimedes finishes his circle first. Then he comes.'),
      ch('The river school', 'Varanasi, by tradition c. 600 BC', 'sushruta', 'sushruta', ['By the river, students cut into gourds and lotus stems, long before they may touch a patient.', 'Their teacher asks Gupta Ji for the hand he keeps in his pocket. He wants to see whether it is steady.'], 'Sushruta joins. The hand is fine, he says. It is only lazy.'),
      ch('The light in the shed', 'Paris, 1898', 'curie', 'curie', ['In a cold shed in Paris, something glows in the dark that nobody has a name for yet.', 'Marie Curie has tonnes of ore to stir and very little time for visitors.'], 'She joins, and tells everybody to keep their distance from the luggage.'),
      ch('The quiet mind', 'Himalaya, by tradition', 'patanjali', 'patanjali', ['Higher up, where the paths end, sits the sage who gathered the teaching of yoga into fewer than two hundred short lines.', 'He does not get up. He does not have to.'], 'Patanjali joins without a word. The whole group is quieter since.'),
      ch('The storm maker', 'Colorado Springs, 1899', 'tesla', 'tesla', ['On a high plain in Colorado stands a wooden house with a mast. At night, lightning comes out of it.', 'Nikola Tesla is making the storm himself, and he would like somebody to stand in it.'], 'Tesla joins. Every lamp on the way lights up when he walks past.'),
      ch('The last proof', 'Göttingen, 1918', 'noether', 'noether', ['One name is left. Einstein himself looked up to her.', 'Emmy Noether proved why the laws of nature keep what they keep. Everything the others taught Gupta Ji, she will give back to him.'], 'She joins last. Twelve minds stand in one room now, and nothing of what they knew is lost.'),
    ],
    end: 'The Twelve are together. Gupta Ji goes back to work. He has a game to finish, and it is about them.',
  },
  newton: {
    title: 'The Miracle Year', intro: 'A farmer’s son is sent home from university by the plague, and uses the quiet to rebuild the universe.',
    chapters: [
      ch('Sent home', 'Woolsthorpe, 1665', 'galileo', 'newton', ['In 1665 the plague closes Cambridge. Isaac Newton, 22 years old, goes back to his mother’s farm.', 'He has read Galileo: a moving body needs no push to keep moving. If that is true, what holds the Moon on its path?'], 'The idea became Newton’s first law of motion. He built on Galileo’s work, and said openly that others came before him.'),
      ch('The colours in white', 'Cambridge, 1672', 'raman', 'raman', ['Newton lets sunlight through a small hole and a glass prism. White light opens into a band of colours.', 'A second prism cannot split a single colour any further. So the colours were in the light from the start. Many scholars refuse to believe it.'], 'He published his theory of colours in 1672. Raman’s work on scattered light, 250 years later, still begins with splitting it.'),
      ch('A question from Halley', 'London, 1684', 'archimedes', 'archimedes', ['Edmond Halley asks which path a planet takes if the pull of the Sun weakens with the square of the distance. An ellipse, says Newton. He has worked it out, but cannot find the paper.', 'So he writes it all down again, in the strict geometry of the ancient Greeks.'], 'The answer grew into the Principia, printed in 1687. Halley paid for the printing himself.'),
      ch('Forty-three seconds', 'Bern, 1905', 'einstein', 'einstein', ['For more than two hundred years Newton’s gravity explains the tides, the comets and the planets.', 'Only Mercury is off, by 43 seconds of arc in a century. A clerk in Bern will find out why.'], 'Einstein’s theory explained Mercury in 1915. Newton’s laws are still what flies a spacecraft to the Moon.'),
    ],
    end: 'Newton compared himself to a boy on the seashore who picks up a smooth pebble now and then, with the great ocean of truth undiscovered before him.',
  },
  einstein: {
    title: 'The Patent Clerk', intro: 'He could not find a post at a university, so he changed physics from a desk in the patent office.',
    chapters: [
      ch('Third class', 'Bern, 1905', 'newton', 'einstein', ['Albert Einstein is a technical expert, third class, at the Swiss patent office. In 1905 he writes four papers that turn physics around.', 'One of them says there is no clock that ticks for everybody. Newton had thought the opposite.'], 'Special relativity was published that September. In November came a short addition: energy and mass are the same thing.'),
      ch('Grains of light', 'Bern, 1905', 'tesla', 'tesla', ['Light is a wave. Everybody knows that. Einstein suggests it also arrives in small packets, and that this explains how light knocks electrons out of metal.', 'Nikola Tesla never accepted Einstein’s physics, and said so in the newspapers.'], 'This paper, not relativity, was named when he received the Nobel Prize for 1921.'),
      ch('The happiest thought', 'Bern, 1907', 'galileo', 'galileo', ['Sitting at his desk, Einstein has what he later called the happiest thought of his life: somebody who is falling does not feel their own weight.', 'Galileo had seen that everything falls alike. Einstein now asks what that says about space itself.'], 'It took him eight more years to turn the thought into general relativity.'),
      ch('The eclipse', 'Príncipe and Sobral, 29 May 1919', 'aryabhata', 'aryabhata', ['If gravity bends light, stars close to the Sun must seem to move a little. They can only be seen there when the Moon covers the Sun.', 'Aryabhata explained eclipses as plain shadows. Now two expeditions wait for one.'], 'The stars had moved by about as much as the theory said. Einstein woke up famous.'),
    ],
    end: 'Every phone that finds its way by satellite corrects its clocks for both of his theories.',
  },
  galileo: {
    title: 'And Yet It Moves', intro: 'He looked for himself instead of believing the books, and paid for it with his freedom.',
    chapters: [
      ch('The little balance', 'Florence, 1586', 'archimedes', 'archimedes', ['At 22, Galileo reads how Archimedes is supposed to have tested the king’s crown in a bathtub. He finds the story too crude for so great a mind.', 'He builds a small balance that weighs metals in air and in water, and proposes that Archimedes did it like that.'], 'La Bilancetta was his first scientific work. It was passed around by hand and printed only after his death.'),
      ch('Two weights, one tower', 'Pisa, 1589', 'newton', 'galileo', ['Heavy things fall faster: Aristotle said so. Galileo teaches in Pisa and does not believe it.', 'That he dropped two weights from the leaning tower was told later by his student Viviani, and may be a legend. That he timed balls rolling down slopes is not.'], 'He found that the distance grows with the square of the time. Newton built his laws on it.'),
      ch('Four little stars', 'Padua, January 1610', 'aryabhata', 'aryabhata', ['Galileo points his improved telescope at Jupiter. Four small stars stand beside it, and every night they have moved.', 'They circle Jupiter. So not everything circles the Earth. Aryabhata had already set the Earth itself turning.'], 'He printed his discovery within weeks. The four moons are called the Galilean moons today.'),
      ch('The trial', 'Rome, 1633', 'einstein', 'einstein', ['The Inquisition orders him to deny that the Earth moves. He is 69 years old, and he kneels and does it.', 'That he then whispered “and yet it moves” is almost certainly a legend. But he had already explained why nobody feels the motion: below deck on a smooth ship, everything seems at rest.'], 'He was kept under house arrest until his death, and wrote his best book there. Einstein’s relativity begins with that ship.'),
    ],
    end: 'In 1992 the Church admitted that it had been wrong about him. A spacecraft with his name was already on its way to Jupiter.',
  },
  raman: {
    title: 'Why Is the Sea Blue?', intro: 'A civil servant who did physics before breakfast and after work, and brought a Nobel Prize to Calcutta.',
    chapters: [
      ch('Before and after office', 'Calcutta, 1907', 'tesla', 'tesla', ['C. V. Raman is 18 when he gets a safe post in the finance service. On his way to work he sees the sign of a laboratory that hardly anybody uses.', 'For ten years he does research there before and after office hours. He begins with vibrations: strings, violins and drums.'], 'He showed why the Indian drums mridangam and tabla sound like notes and not like noise: their loaded skins vibrate in harmony.'),
      ch('The voyage home', 'Mediterranean Sea, 1921', 'newton', 'raman', ['On the ship home from England, Raman looks at the deep blue of the Mediterranean. The sea only mirrors the sky, says the accepted answer.', 'He blocks the reflection with a prism. The blue stays. The water itself is scattering the light.'], 'He sent his result off before the voyage was over, and then began to look for what else light does in matter.'),
      ch('A new radiation', 'Calcutta, 28 February 1928', 'einstein', 'einstein', ['With his student K. S. Krishnan, Raman sends light of a single colour through clear liquids. A faint trace comes out in another colour.', 'The light has given a little of its energy to the molecules. That works only if light comes in packets, as Einstein had said.'], 'Every substance shifts light in its own way, like a fingerprint. India celebrates 28 February as National Science Day.'),
      ch('Stockholm', 'Stockholm, 1930', 'curie', 'curie', ['Raman was so sure of the prize that he is said to have booked his passage to Sweden months early.', 'He is the first Asian to win a Nobel Prize in a science. Marie Curie, born on the same day of the year as he was, has two.'], 'The apparatus of his discovery was simple and cheap. Asking the question was the expensive part.'),
    ],
    end: 'Today his effect finds out what is in a painting, a medicine or a stone on Mars, without touching it.',
  },
  archimedes: {
    title: 'The Defender of Syracuse', intro: 'He wanted to be left alone with his circles. His city needed him for something else.',
    chapters: [
      ch('The king’s crown', 'Syracuse, c. 250 BC', 'galileo', 'archimedes', ['King Hiero suspects that his goldsmith has mixed silver into a crown. Archimedes is to find out without damaging it.', 'That he jumped out of his bath and ran through the streets shouting “eureka” was written down two centuries later, and may be a legend. The law of floating bodies is his own.'], 'A body in water loses as much weight as the water it pushes away. Every ship is built on that sentence.'),
      ch('Cornering the circle', 'Syracuse, c. 250 BC', 'aryabhata', 'aryabhata', ['How long is the edge of a circle? Archimedes draws one polygon inside it and one outside, and doubles their corners until there are 96.', 'So he traps pi between two fractions. Aryabhata will come closer still, seven centuries later.'], 'Pi lies between 3 10/71 and 3 1/7. The second number is still used at school.'),
      ch('A place to stand', 'Syracuse, c. 240 BC', 'newton', 'newton', ['With a long enough lever, a small force moves any weight. Archimedes proves it like a theorem of geometry.', 'It is told that he pulled a loaded ship over land with one hand, by pulleys, to convince the king.'], 'Force times distance stays the same. Newton’s mechanics still weighs things this way.'),
      ch('The siege', 'Syracuse, 213 BC', 'tesla', 'archimedes', ['Rome attacks from the sea. Catapults of every range answer, and iron claws lift the ships by the bow.', 'The mirrors that set ships on fire appear only in much later stories. The machines were frightening enough without them.'], 'The city held for about two years. When it fell in 212 BC, a soldier killed Archimedes, against the orders of his own general.'),
    ],
    end: 'He asked for a sphere inside a cylinder on his grave. Of everything he had found, he was proudest of that proof.',
  },
  curie: {
    title: 'Two Medals', intro: 'She was not allowed to study in her own country. She became the first person to win the Nobel Prize twice.',
    chapters: [
      ch('The flying university', 'Warsaw, 1885', 'galileo', 'galileo', ['Maria Skłodowska finishes school at the top of her class. The university in Warsaw does not take women.', 'So she studies in secret, at a “flying university” that keeps changing rooms so that the police will not find it. She works as a governess and saves for Paris.'], 'In 1891 she reached Paris. Two years later she was the best of her year in physics.'),
      ch('The shed', 'Paris, 1898', 'raman', 'curie', ['Uranium ore gives off more rays than the uranium in it can explain. There must be something else inside.', 'In a leaking shed, Marie and Pierre Curie boil down tonnes of ore, pot by pot, to find it.'], 'They found two new elements, polonium and radium. In 1902 she held a tenth of a gram of pure radium salt.'),
      ch('The little Curies', 'France, 1914', 'sushruta', 'sushruta', ['War. Surgeons search for bullets with their fingers. Marie Curie fits out cars with X-ray machines and drives to the front herself.', 'She trains about 150 women to use them. Sushruta would have understood: see first, then cut.'], 'The soldiers called the cars “petites Curies”. More than a million wounded were X-rayed.'),
      ch('Twice', 'Stockholm, 1911', 'einstein', 'einstein', ['1903: the Nobel Prize in Physics, with Pierre Curie and Henri Becquerel. 1911: the Nobel Prize in Chemistry, alone.', 'The newspapers write about her private life instead. Einstein writes her a letter and tells her not to read them.'], 'Nobody else has ever won the prize in two different sciences.'),
    ],
    end: 'She never patented radium: it belonged to science. Her notebooks are still radioactive, and are kept in boxes lined with lead.',
  },
  tesla: {
    title: 'The Current That Comes Back', intro: 'He saw whole machines in his head before he built them, and gave the world its electric power.',
    chapters: [
      ch('A walk in the park', 'Budapest, 1882', 'galileo', 'galileo', ['Tesla walks through a park and recites Goethe. Suddenly he sees it: a magnetic field that turns by itself, driven by currents that swing back and forth.', 'He draws the motor in the sand with a stick. There is nothing in it that wears out.'], 'Two years later he arrived in New York with, as he told it, four cents in his pocket.'),
      ch('The war of the currents', 'Chicago, 1893', 'newton', 'newton', ['Edison’s current flows one way and does not reach far. Tesla’s comes and goes, and can cross a country.', 'Edison’s side warns the public that it kills. Westinghouse and Tesla light a whole world’s fair with it.'], 'Three years later the power of Niagara Falls lit the city of Buffalo, some 40 kilometres away.'),
      ch('The house of lightning', 'Colorado Springs, 1899', 'raman', 'tesla', ['High on the plain, Tesla builds the largest coil anybody has seen, and makes bolts metres long.', 'He is after resonance: small pushes at the right moment, until the whole Earth rings.'], 'The picture of him reading calmly under the sparks is a double exposure. The sparks were real.'),
      ch('The tower', 'Long Island, 1901', 'einstein', 'einstein', ['At Wardenclyffe a tower rises that is meant to send messages, and later power, around the world without wires.', 'The money runs out. The tower is never finished.'], 'It was torn down in 1917. In 1943, months after his death, the Supreme Court threw out key claims of Marconi’s radio patent, partly because Tesla’s work came first.'),
    ],
    end: 'The unit of magnetic field strength is called the tesla. The current in your wall still comes back, fifty or sixty times a second.',
  },
  noether: {
    title: 'What Never Changes', intro: 'She was not allowed to teach under her own name. She found the reason why energy is never lost.',
    chapters: [
      ch('Listening at the back', 'Erlangen, 1900', 'archimedes', 'archimedes', ['Emmy Noether may sit in on lectures if the professor agrees. There are two women in the whole university.', 'She takes her doctorate in 1907 with the highest honours. Then she works at the institute for seven years, without pay or title.'], 'She later called her own dissertation rubbish. She had seen that algebra could be done with ideas, not with endless formulas.'),
      ch('Under another name', 'Göttingen, 1915', 'newton', 'noether', ['Hilbert and Klein call her to Göttingen, the centre of mathematics. The faculty refuses to let a woman teach.', 'So her lectures are announced under Hilbert’s name, “with the support of Fräulein Dr. Noether”.'], 'In 1919 she was finally allowed to teach under her own name. She first got a small salary in 1923.'),
      ch('The theorem', 'Göttingen, 1918', 'einstein', 'einstein', ['In Einstein’s new theory, energy does not seem to be conserved as it should. Hilbert asks Noether.', 'She answers a much larger question: for every symmetry of nature, there is something that stays the same.'], 'The laws are the same today and tomorrow, therefore energy is conserved. Einstein was impressed, and wrote to Hilbert to say so.'),
      ch('Exile', 'Bryn Mawr, 1933', 'curie', 'curie', ['The Nazis dismiss her at once, because she is Jewish. She goes on teaching her students in her flat for a while.', 'Then she leaves for a women’s college in America, and lectures in Princeton once a week.'], 'She died in 1935, only 53 years old. Einstein wrote to the New York Times that she had been a creative mathematical genius.'),
    ],
    end: 'Modern physics looks for symmetries first and particles second. It has been following her ever since.',
  },
  aryabhata: {
    title: 'The Turning Earth', intro: 'At 23 he put the sky into 121 verses, and set the Earth in motion.',
    chapters: [
      ch('At twenty-three', 'Kusumapura, 499', 'archimedes', 'aryabhata', ['Aryabhata completes the Aryabhatiya: arithmetic, geometry, time and the sky, in verses short enough to learn by heart.', 'A circle 20,000 across is 62,832 around, he writes, and adds a word that means “approaching”: he knew it was not exact.'], 'That makes pi 3.1416. For the next centuries hardly anybody came closer.'),
      ch('The half-chord', 'Kusumapura, 499', 'newton', 'newton', ['Astronomers had worked with the whole chord of an arc, like the string of a bow. Aryabhata takes half of it, and lists its values in 24 steps.', 'He packs the entire table into a single verse.'], 'His word jya travelled to Arabic as jiba, was misread as a word for “bay”, and became the Latin sinus. We say sine.'),
      ch('The boat on the river', 'Kusumapura, 499', 'galileo', 'galileo', ['Somebody in a boat sees the trees on the bank glide backwards. In just this way, he writes, the fixed stars seem to move west.', 'It is the Earth that turns. Even his own admirers will spend centuries explaining that line away.'], 'He gave the length of one turn of the Earth against the stars to within a fraction of a second.'),
      ch('The shadow', 'Kusumapura, 499', 'einstein', 'einstein', ['In the old stories, a demon called Rahu swallows the Sun. Aryabhata calculates instead.', 'The Moon covers the Sun, and the great shadow of the Earth covers the Moon. He shows how to work out the size of the shadow.'], 'An eclipse became something to look forward to. Einstein’s theory was tested in the shadow of one.'),
    ],
    end: 'On 19 April 1975 India’s first satellite went up to circle the turning Earth. It was named Aryabhata.',
  },
  bhaskara: {
    title: 'Lilavati', intro: 'He wrote mathematics to be enjoyed, and reached ideas that Europe met centuries later.',
    chapters: [
      ch('A book named Lilavati', '1150', 'aryabhata', 'bhaskara', ['Bhaskaracharya is 36 when he finishes his great work. Its first part, Lilavati, asks its questions of a bright young woman.', 'A later legend says she was his daughter, and that a pearl fell into the water clock and stopped it before her wedding hour. The book itself does not tell it.'], 'For centuries children in India learned arithmetic from Lilavati, with bees, swans and broken bamboo.'),
      ch('The wheel that never stops', '1150', 'archimedes', 'archimedes', ['In his chapter on instruments he describes a wheel with hollow spokes, half filled with mercury, that should keep turning by itself.', 'It cannot work: what falls on one side has to be lifted on the other. But the drawing travelled, and people kept trying for centuries.'], 'It took until the 19th century to prove that no such machine can exist. Here the wheel slows down, as it must.'),
      ch('The cyclic method', '1150', 'newton', 'newton', ['Find whole numbers so that 61 times one square, plus one, is another square. It looks harmless.', 'Bhaskaracharya goes round and round with a method called chakravala, and each round brings him closer.'], 'The smallest answer is 226,153,980 and 1,766,319,049. Fermat put the same question to Europe’s best in 1657, five hundred years later.'),
      ch('The speed of an instant', '1150', 'einstein', 'einstein', ['How fast is a planet at this very moment, not on average over a day? He works with tiny steps of time and sees that at the highest point the change is nothing.', 'He also asks what a number divided by zero is, and compares it with the endless and unchanging.'], 'These are first steps towards calculus. The Earth, he wrote, draws heavy things towards itself.'),
    ],
    end: 'A satellite named Bhaskara followed Aryabhata’s in 1979. The long conversation goes on.',
  },
  sushruta: {
    title: 'The Steady Hand', intro: 'The book that bears his name taught surgeons for two thousand years: practise first, then heal.',
    chapters: [
      ch('Gourds and lotus stems', 'Varanasi, by tradition c. 600 BC', 'curie', 'sushruta', ['Nobody may cut a patient who has only read about it. In the Sushruta Samhita, students practise cuts on gourds, stitches on cloth and hide, and opening veins on lotus stems.', 'Knowledge without practice, the book warns, is as little use as practice without knowledge.'], 'Surgeons still train on models before they operate. The idea is in his ninth chapter.'),
      ch('A new nose', 'Varanasi, by tradition c. 600 BC', 'galileo', 'galileo', ['To lose one’s nose was a punishment. The book tells how to build a new one: measure it with a leaf, cut a flap of skin of that size and stitch it in place while it stays alive.', 'It is one of the oldest descriptions of plastic surgery.'], 'In 1794 a London magazine described such an operation in India. Surgeons in Europe then learned it from there.'),
      ch('One hundred and seven', 'Himalaya, by tradition', 'patanjali', 'patanjali', ['A surgeon has to know where not to cut. The book lists 107 marmas, points where flesh, vessels, sinews, bones and joints meet and a wound is dangerous.', 'One teacher knows the body to heal it. The other knows it to quiet it.'], 'Each point has its place, its size, and what happens if it is hurt. It was meant as a warning, not as a weapon.'),
      ch('One hundred and twenty-one', 'Varanasi, by tradition c. 600 BC', 'tesla', 'tesla', ['101 blunt instruments and 20 sharp ones: many are shaped like the mouths of lions, crows and herons, to hold and to pull.', 'And the most important instrument of all, the book says, is the hand.'], 'Forceps in today’s hospitals still open like a beak.'),
    ],
    end: 'The book was translated into Arabic in the 8th century and travelled west. When Sushruta lived is uncertain. That he taught is not.',
  },
  patanjali: {
    title: 'The Still Mind', intro: 'Almost nothing is known about him. The path he wrote down is walked all over the world.',
    chapters: [
      ch('The second line', 'Himalaya, by tradition', 'sushruta', 'patanjali', ['The Yoga Sutras define yoga in their second line: it is the stilling of the movements of the mind.', 'All the other lines explain how to get there.'], 'The whole text is fewer than two hundred short sentences. Students learned it by heart, and teachers explained it.'),
      ch('Eight limbs', 'Kusumapura, 499', 'aryabhata', 'aryabhata', ['Restraint, observance, posture, breath, drawing back the senses, concentration, meditation, absorption: eight limbs of one path.', 'The very first restraint is ahimsa, to do no harm. He meets his rival with open hands.'], 'Posture is only one limb of eight. In the text it has to be steady and comfortable, and little more is said about it.'),
      ch('The breath', 'Mediterranean Sea, 1921', 'raman', 'raman', ['When the breath is restless, the mind is too. The fourth limb is to let the breath grow long and fine.', 'Raman studied how a string and a drum come to rest in a clear note. Here it is a person who does.'], 'The sutras speak of place, time and number of the breath. People still practise it by counting.'),
      ch('The seer', 'Bern, 1905', 'einstein', 'einstein', ['When the mind is still, says the third line, the seer rests in their own nature.', 'Einstein asks what every observer sees. Patanjali asks who is seeing.'], 'In the 11th century the scholar al-Biruni put the teaching into Arabic. It has been travelling ever since.'),
    ],
    end: 'When he lived is debated, and whether the grammarian Patanjali was the same man is too. The stillness does not depend on it.',
  },
};

/* ---------------- how far the player has come ---------------- */
export type Chaptered = Partial<Record<FighterId, number>>;
/** Gupta Ji's chapters are the duels themselves, so his story is told by whom he has won over. */
export const chapterDone = (s: Save, id: FighterId, n: number): boolean => (id === 'gupta' ? owns(s, STORIES.gupta.chapters[n].foe) : n < (s.chapters[id] ?? 0));
export const nextChapter = (s: Save, id: FighterId): number => { const n = STORIES[id].chapters.findIndex((_, i) => !chapterDone(s, id, i)); return n < 0 ? STORIES[id].chapters.length : n; };
export const storyDone = (s: Save, id: FighterId): boolean => nextChapter(s, id) >= STORIES[id].chapters.length;
/** wins still needed before a chapter opens: only Gupta Ji ever has to wait, for a rival's duel */
export function chapterWait(s: Save, id: FighterId, n: number): number { const c = STORIES[id].chapters[n]; return id !== 'gupta' || owns(s, c.foe) || duelReady(s, c.foe) ? 0 : winsTo(s, c.foe); }
/** a chapter can be played once everything before it is done, and again at any time after */
export const chapterOpen = (s: Save, id: FighterId, n: number): boolean => chapterDone(s, id, n) || (id === 'gupta' ? duelReady(s, STORIES.gupta.chapters[n].foe) : n === nextChapter(s, id));
