// The desk, as text alone (docs/TOLD.md part 9): what is there, where it lies, and what each thing done to it does.
// It lies under the story. `Text` is how a thing or an Action is named, `Telling` what the player is told when it happens,
// `Refusal` why not, `Words` what can be typed for it; `…` is the place of the thing.
// A story that gives a rule of its own one of these names takes its place, as any higher layer does.
Desk World {
    // Where each thing is at home on the desk. What is brought along lies on the spare marks of the place (room.story).
    Gotchii belongs at Desk Middle.
    Sponge belongs at Desk Left.
    Basin belongs at Desk Back Left.
    Towel belongs at Desk Front Left.
    Brush belongs at Desk Front Right.
    Spoon belongs at Desk Right.
    Bowl belongs at Desk Back Right.
    Lamp belongs at Desk Far Left.
    Radio belongs at Desk Far Right.
    Jar belongs at Desk Back Middle.
    Desk Left is a Mark of the Desk.
    Desk Right is a Mark of the Desk.
    Desk Back Left is a Mark of the Desk.
    Desk Back Right is a Mark of the Desk.
    Desk Front Left is a Mark of the Desk.
    Desk Front Right is a Mark of the Desk.
    Desk Far Left is a Mark of the Desk.
    Desk Far Right is a Mark of the Desk.
    Desk Back Middle is a Mark of the Desk.

    // ─── Gotchii: 0 is fine, 1 is the worst ───
    Gotchii is on the Desk,
        has Text "Gotchii",
        has Description "A lump of skin the colour of your own, with two eyes that are not the same size, a small mouth, and one tooth.",
        has Refusal "He is fine where he sits.",
        has Hunger 0.5, has Dirt 0.6, has Tangle 0.6, has Fatigue 0.3, has Wetness 0.
    Inside Out has Refusal "He is inside out: a smooth ball, no mouth and no hair. Turn him back first."
    Asleep has Refusal "He is the right side out already."

    // ─── What can be held, one thing in each hand ───
    Sponge is a Prop, is on the Desk,
        has Text "the sponge",
        has Description "A yellow sponge, worn round at the corners. It smells a little of soap."
    Wet has Refusal "The sponge is dry. Dip it in the basin first."

    Towel is a Prop, is on the Desk,
        has Text "the towel",
        has Description "A small towel, folded in four, gone rough from too many washes."

    Brush is a Prop, is on the Desk,
        has Text "the brush",
        has Description "A flat wooden brush, a few bristles missing. Some of his hair is still in it."

    Spoon is a Prop, is on the Desk,
        has Text "the spoon",
        has Description "A small metal spoon, bent once and bent back."
    Loaded has Refusal "The spoon is empty. Dip it in the bowl first."

    // ─── What stays ───
    Basin is on the Desk,
        has Text "the basin",
        has Words "basin of water, water",
        has Description "An enamel basin, chipped at the rim, half full of lukewarm water.",
        has Refusal "It is full to the brim when it moves. Better leave the basin where it is."
    Bowl is on the Desk,
        has Text "the bowl",
        has Words "bowl of mush, mush",
        has Description "A bowl of mush: beige, thick, still warm. He loves it.",
        has Refusal "The bowl is fine there, within reach of the spoon."
    // Its candies are taken out one at a time, for him. (In the room in 3D it can be carried about, and spilt.)
    Jar is on the Desk, has Candies 12,
        has Text "the jar of candies",
        has Words "jar, candy, candies, sweets",
        has Description "An open glass jar of round boiled sweets, striped, in six colours.",
        has Refusal "The jar is fine there. It tips over easily."
    Empty has Refusal "The jar is empty."
    Lamp is on the Desk, is Lit,
        has Text "the lamp",
        has Words "desk lamp, light",
        has Description "A desk lamp on a long bent arm. A touch on its head puts it on or out.",
        has Refusal "The lamp stays on the desk."
    Radio is on the Desk, is Off,
        has Text "the radio",
        has Description "A small cream plastic radio that leans on a missing foot, with a bent antenna and tape on one corner.",
        has Refusal "The radio stays on the desk. It would fall apart."
    On has Refusal "It is so already."

    // ─── Looking ───
    Looking Around is an Action, has Text "Look around", has Words "look, l"
        when { Toma looks around. }
    Looking is an Action, has Text "Look at …", has Words "look, examine, describe, x"
        when { Toma looks at Something. It has Description. }

    In The Lamplight has Telling "The lamp is lit."
        when { Toma looks around. Lamp is On. }
    In The Dim has Telling "The lamp is out. It is dim."
        when { Toma looks around. Lamp is Off. }
    Radio Heard has Telling "The radio is playing, low."
        when { Toma looks around. Radio is On. }

    Lamp Seen Lit has Telling "It is lit."
        when { Toma looks at the Lamp. Lamp is On. }
    Lamp Seen Out has Telling "It is out."
        when { Toma looks at the Lamp. Lamp is Off. }
    Radio Seen Off has Telling "It is off."
        when { Toma looks at the Radio. Radio is Off. }
    Sponge Seen Wet has Telling "It is soaked, and drips."
        when { Toma looks at the Sponge. Sponge is Wet. }
    Sponge Seen Dry has Telling "It is dry."
        when { Toma looks at the Sponge. Sponge is not Wet. }
    Spoon Seen Loaded has Telling "It is heaped with mush."
        when { Toma looks at the Spoon. Spoon is Loaded. }
    Spoon Seen Empty has Telling "It is empty."
        when { Toma looks at the Spoon. Spoon is not Loaded. }
    Jar Seen Low has Telling "There are not many left."
        when { Toma looks at the Jar. Jar has Candies at least 1. Jar has Candies less than 5. }
    Jar Seen Empty has Telling "It is empty, but for a little sugar at the bottom."
        when { Toma looks at the Jar. Jar is Empty. }

    Seen Inside Out has Telling "He is inside out just now: a smooth ball that breathes slowly. He sleeps."
        when { Toma looks at Gotchii. Gotchii is Inside Out. }
    // What is plain to see of his hair the core says (docs/VIEWS.md part 6.4). Without a hair his head is told instead.
    Seen Hairy has Telling "His hair grows in patches, wherever it likes."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii is not Bald. Gotchii is not Shaved. }
    Seen Shaved has Telling "He is shaved. What is left is stubble, and it prickles."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii is Shaved. }
    Seen Shaved Here has Telling "Part of it is shaved down to the stubble."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii is Shaved In Places. }
    Seen Bald Here has Telling "In one spot nothing grows any more: bare skin, a little shiny."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii is Bald In Places. }
    Seen Long Haired has Telling "It has grown long."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii is Long Haired. }
    Seen Cropped has Telling "It is cut short."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii is Cropped. }
    Seen Starving has Telling "He drools. His belly growls: he is very hungry."
        when { Toma looks at Gotchii. Gotchii has Hunger at least 0.7. Gotchii is not Inside Out. }
    Seen Hungry has Telling "He looks a little hungry."
        when { Toma looks at Gotchii. Gotchii has Hunger at least 0.3. Gotchii has Hunger less than 0.7. Gotchii is not Inside Out. }
    Seen Fed has Telling "He is well fed."
        when { Toma looks at Gotchii. Gotchii has Hunger less than 0.3. Gotchii is not Inside Out. }
    Seen Filthy has Telling "He is filthy, grey in the folds."
        when { Toma looks at Gotchii. Gotchii has Dirt at least 0.5. Gotchii is not Inside Out. }
    Seen Dirty has Telling "There is some dirt on him."
        when { Toma looks at Gotchii. Gotchii has Dirt at least 0.1. Gotchii has Dirt less than 0.5. Gotchii is not Inside Out. }
    Seen Clean has Telling "He is clean."
        when { Toma looks at Gotchii. Gotchii has Dirt less than 0.1. Gotchii is not Inside Out. }
    Seen Bald has Telling "There is not one hair left on him. His head shines like a boiled egg, and he seems rather proud of it."
        when { Toma looks at Gotchii. Gotchii is Bald. Gotchii is not Inside Out. }
    Seen Tangled has Telling "His hair hangs in knots."
        when { Toma looks at Gotchii. Gotchii has Tangle at least 0.3. Gotchii is not Inside Out. Gotchii is not Bald. Gotchii is not Shaved. }
    Seen Combed has Telling "His hair stands up, free of knots."
        when { Toma looks at Gotchii. Gotchii has Tangle less than 0.3. Gotchii is not Inside Out. Gotchii is not Bald. Gotchii is not Shaved. Gotchii does not have Hairstyle. }
    Seen Parted has Telling "His hair is combed to the side, free of knots."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii has Hairstyle "part". }
    Seen In Spikes has Telling "His hair is combed up into spikes, free of knots."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii has Hairstyle "spike". }
    Seen Flat has Telling "His hair is combed flat, free of knots."
        when { Toma looks at Gotchii. Gotchii is not Inside Out. Gotchii has Hairstyle "flat". }
    Seen Tired has Telling "His lids are heavy."
        when { Toma looks at Gotchii. Gotchii has Fatigue at least 0.5. Gotchii is not Inside Out. }
    Seen Wet has Telling "He is wet."
        when { Toma looks at Gotchii. Gotchii has Wetness at least 0.1. }

    // ─── Taking and putting down ───
    Taking is an Action, has Text "Take …", has Words "take, get, grab, pick up, pick … up",
        has Telling "You take ….",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma takes Something. It is a Prop. Toma has Free Hands at least 1. }
        then { Toma holds It. It is not on the Desk. Toma grabs It. }
    Putting Down is an Action, has Text "Put … on the desk", has Words "put, put down, put … down, drop, leave, release",
        has Telling "You put … on the desk.",
        has Refusal "You do not hold …."
        when { Toma puts Something on the Desk. It is a Prop. Toma holds It. }
        then { Toma does not hold It. It is on the Desk. Toma releases It. It lands. }

    // ─── One thing in another ───
    Soaking is an Action, has Text "Dip the sponge in the basin", has Words "dip, put, wet, soak",
        has Telling "The sponge drinks the water and comes out heavy, dripping.",
        has Refusal "You need the sponge in your hand."
        when { Toma dips the Sponge in the Basin. Toma holds the Sponge. }
        then { Sponge is Wet, has Water 4. }
    Loading is an Action, has Text "Dip the spoon in the bowl", has Words "dip, put, fill, load",
        has Telling "The spoon sinks into the mush and comes out heaped.",
        has Refusal "You need the spoon in your hand."
        when { Toma dips the Spoon in the Bowl. Toma holds the Spoon. }
        then { Spoon is Loaded. }
    Wrung Out has Telling "The sponge is dry again."
        when { Sponge is Wet. Sponge has Water less than 1. }
        then { Sponge is not Wet. }

    // ─── Care ───
    Washing is an Action, has Text "Wash Gotchii", has Words "wash, clean, scrub",
        has Telling "The sponge squelches over him, in suds. Grey water runs down.",
        has Refusal "You need the sponge in your hand, and wet."
        when { Toma washes Gotchii. Toma holds the Sponge. Sponge is Wet. Gotchii is not Wrapped. }
        then { Gotchii loses Dirt 0.25, gains Wetness 0.25, is Washed. Sponge has Water 1 less. }
    Washed In Part has Telling "There is still dirt on him."
        when { Toma washes Gotchii. Gotchii has Dirt at least 0.1. }
    Washed Clean has Telling "He is clean, and dripping."
        when { Toma washes Gotchii. Gotchii has Dirt less than 0.1. }

    Drying is an Action, has Text "Dry Gotchii", has Words "dry, wipe, rub",
        has Telling "You rub him with the towel. He leans into it.",
        has Refusal "You need the towel in your hand."
        when { Toma dries Gotchii. Toma holds the Towel. Gotchii is not Wrapped. }
        then { Gotchii loses Wetness 0.35, is Dried. }
    Dried In Part has Telling "He is still damp."
        when { Toma dries Gotchii. Gotchii has Wetness more than 0. }
    Dried Through has Telling "He is dry."
        when { Toma dries Gotchii. Gotchii has Wetness at most 0. }

    Feeding is an Action, has Text "Feed Gotchii", has Words "feed, give",
        has Telling "He slurps the spoon clean, and chews for a long time.",
        has Refusal "You need the spoon in your hand, and full."
        when { Toma feeds Gotchii. Toma does not feed Gotchii at the Jar. Toma holds the Spoon. Spoon is Loaded. Gotchii is not Inside Out. Gotchii is not Wrapped. }
        then { Gotchii loses Hunger 0.2, is Fed. Spoon is not Loaded. }
    // It feeds him too, a little: whoever waits for `Toma feeds Gotchii.` hears this as well.
    Giving A Candy is an Action, has Text "Give Gotchii a candy", has Words "give, give candy, feed candy, feed … candy",
        has Telling "You fish a candy out of the jar. He takes it from your fingers, and it cracks on his one tooth.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma feeds Gotchii at the Jar. Gotchii is not Inside Out. Jar is not Empty. Toma has Free Hands at least 1. Gotchii is not Wrapped. }
        then { Gotchii loses Hunger 0.05, is Fed. Jar has Candies 1 less. }
    Last Candy has Telling "That was the last one."
        when { Jar has Candies less than 1. Jar is not Empty. }
        then { Jar is Empty. }
    Filled Again
        when { Jar has Candies at least 1. Jar is Empty. }
        then { Jar is not Empty. }
    Fed In Part has Telling "He opens his mouth again: he wants more."
        when { Toma feeds Gotchii. Gotchii has Hunger at least 0.2. }
    Fed Full has Telling "He burps. That was enough."
        when { Toma feeds Gotchii. Gotchii has Hunger less than 0.2. }

    Brushing is an Action, has Text "Brush Gotchii", has Words "brush, comb",
        has Telling "The bristles go through his hair. He purrs.",
        has Refusal "You need the brush in your hand."
        when { Toma brushes Gotchii. Toma holds the Brush. Gotchii is not Inside Out. Gotchii is not Bald. Gotchii is not Wrapped. }
        then { Gotchii loses Tangle 0.25, is Brushed. }
    // A deed all the same: a story that wants him brushed goes on.
    Brushing Him Bald is an Action, has Text "Brush Gotchii", has Words "brush, comb",
        has Telling "There is nothing to brush. The bristles squeak over his bare head, and he purrs all the same.",
        has Refusal "You need the brush in your hand."
        when { Toma brushes Gotchii. Toma holds the Brush. Gotchii is not Inside Out. Gotchii is Bald. Gotchii is not Wrapped. }
        then { Gotchii is Brushed. }
    Nothing To Tangle
        when { Gotchii is Bald. Gotchii has Tangle more than 0. }
        then { Gotchii has Tangle 0. }
    // Damp, neither dry nor dripping, half as much again: `CARE.wet.eases` of src/gotchii/careConfig.js.
    Brushed Damp has Telling "His hair is damp, and more of it comes undone."
        when { Toma brushes Gotchii. Gotchii has Wetness more than 0.04. Gotchii has Wetness less than 0.6. Gotchii is not Bald. }
        then { Gotchii loses Tangle 0.125. }
    Brushed In Part has Telling "The brush still catches in knots."
        when { Toma brushes Gotchii. Gotchii has Tangle at least 0.225. }
    // Each of the three is read where `Brushed Damp` has got to: told one after another they have to make sense.
    Brushed Nearly has Telling "The last knots give way."
        when { Toma brushes Gotchii. Gotchii has Tangle at least 0.1. Gotchii has Tangle less than 0.225. }
    Brushed Smooth has Telling "His hair stands up, free of knots."
        when { Toma brushes Gotchii. Gotchii has Tangle less than 0.1. Gotchii is not Bald. }

    // ─── With a bare hand ───
    Stroking is an Action, has Text "Stroke Gotchii", has Words "stroke, pet, caress",
        has Telling "You run your hand over him. He is warm, a little sticky, and he coos.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma strokes Gotchii. Toma has Free Hands at least 1. }
    Poking is an Action, has Text "Poke Gotchii", has Words "poke, touch",
        has Telling "Your finger sinks in. He squeaks.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes Gotchii. Toma has Free Hands at least 1. }
    Pressing is an Action, has Text "Press Gotchii", has Words "press, squeeze",
        has Telling "You press him flat. He strains and squeaks, then springs back.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma presses Gotchii. Toma has Free Hands at least 1. }
    Turning In is an Action, has Text "Turn Gotchii inside out", has Words "turn, flip, turn … inside out",
        has Telling "He creaks like rubber, higher and higher, and pops: a smooth ball that breathes slowly."
        when { Toma flips Gotchii. Gotchii is not Inside Out. }
        then { Gotchii is Inside Out, flips. }
    Turning Back is an Action, has Text "Turn Gotchii back", has Words "turn, flip, turn … back",
        has Telling "He creaks, and pops back out: two eyes, one tooth, all of him. He blinks."
        when { Toma flips Gotchii. Gotchii is Asleep. }
        then { Gotchii is not Inside Out, flips. }
    // Inside out he rests, also when it is the story that turned him.
    Falling Asleep
        when { Gotchii is Inside Out. }
        then { Gotchii is Asleep, loses Fatigue 0.5. }
    Waking Up
        when { Gotchii is not Inside Out. }
        then { Gotchii is not Asleep. }
    // A whole period of it does more than the turn itself: he gets up rested. (While no story is loaded, he rests by the moment: room.story.)
    Sleeping On
        when { Period ends. Gotchii is Inside Out. }
        then { Gotchii loses Fatigue 1. }
    Slept On has Telling "Gotchii has slept all that time. He is rested."
        when { Toma waits. Gotchii is Inside Out. }

    // ─── The lamp and the radio ───
    Putting The Lamp Out is an Action, has Text "Put the lamp out", has Words "turn off, turn … off, switch off, switch … off, put out, put … out, touch, poke",
        has Telling "Click. The lamp is out.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes the Lamp. Toma has Free Hands at least 1. Lamp is On. }
        then { Lamp is Off. }
    Putting The Lamp On is an Action, has Text "Put the lamp on", has Words "turn on, turn … on, switch on, switch … on, light, touch, poke",
        has Telling "Click. The lamp is lit.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes the Lamp. Toma has Free Hands at least 1. Lamp is Off. }
        then { Lamp is On. }
    Turning The Radio Off is an Action, has Text "Turn the radio off", has Words "turn off, turn … off, switch off, switch … off, touch, poke",
        has Telling "Click. The radio goes quiet.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes the Radio. Toma has Free Hands at least 1. Radio is On. }
        then { Radio is Off. }
    Turning The Radio On is an Action, has Text "Turn the radio on", has Words "turn on, turn … on, switch on, switch … on, touch, poke",
        has Telling "Click. Static, a whistle, then music.",
        has Refusal "Your hand is full. Put down what you hold first."
        when { Toma pokes the Radio. Toma has Free Hands at least 1. Radio is Off. }
        then { Radio is On. }

    // ─── What is so for one act only ───
    Fed lasts an Act.
    Washed lasts an Act.
    Dried lasts an Act.
    Brushed lasts an Act.
}

Desk World In French {
    Gotchii has Description "Un tas de peau de la même couleur que la tienne, avec deux yeux qui n'ont pas la même taille, une petite bouche et une dent.",
        has Refusal "Il est bien, là où il est."
    Inside Out has Refusal "Il est à l'envers : une boule lisse, sans bouche ni cheveux. Remets-le à l'endroit d'abord."
    Asleep has Refusal "Il est déjà à l'endroit."
    On has Refusal "C'est déjà fait."
    Sponge has Text "l'éponge",
        has Description "Une éponge jaune, aux coins usés. Elle sent un peu le savon."
    Wet has Refusal "L'éponge est sèche. Trempe-la d'abord dans la bassine."
    Towel has Text "la serviette",
        has Description "Une petite serviette pliée en quatre, rêche d'avoir été trop lavée."
    Brush has Text "la brosse",
        has Description "Une brosse plate, en bois, à laquelle il manque quelques poils. Il y a encore de ses cheveux dedans."
    Spoon has Text "la cuillère",
        has Description "Une petite cuillère en métal, tordue une fois et redressée."
    Loaded has Refusal "La cuillère est vide. Plonge-la d'abord dans le bol."
    Basin has Text "la bassine",
        has Words "bassine d'eau, eau",
        has Description "Une bassine émaillée, ébréchée au bord, à moitié pleine d'eau tiède.",
        has Refusal "Elle déborde dès qu'on la bouge. Mieux vaut laisser la bassine où elle est."
    Bowl has Text "le bol",
        has Words "bol de purée, purée",
        has Description "Un bol de purée : beige, épaisse, encore chaude. Il adore ça.",
        has Refusal "Le bol est très bien là, à portée de cuillère."
    Jar has Text "le pot de bonbons",
        has Words "pot, bonbon, bonbons",
        has Description "Un pot de verre ouvert, avec des bonbons ronds et rayés, de six couleurs.",
        has Refusal "Le pot est très bien là. Il se renverse facilement."
    Empty has Refusal "Le pot est vide."
    Lamp has Text "la lampe",
        has Words "lampe de bureau, lumière",
        has Description "Une lampe de bureau au long bras plié. On touche sa tête pour l'allumer ou l'éteindre.",
        has Refusal "La lampe reste sur le bureau."
    Radio has Text "la radio",
        has Description "Une petite radio en plastique crème, bancale, avec une antenne tordue et du ruban adhésif sur un coin.",
        has Refusal "La radio reste sur le bureau. Elle tomberait en morceaux."

    Looking Around has Text "Regarder autour", has Words "regarder, regarde, r".
    Looking has Text "Regarder …", has Words "regarde, examiner, examine, décrire, décris, x".
    In The Lamplight has Telling "La lampe est allumée."
    In The Dim has Telling "La lampe est éteinte. Il fait sombre."
    Radio Heard has Telling "La radio joue, tout bas."
    Lamp Seen Lit has Telling "Elle est allumée."
    Lamp Seen Out has Telling "Elle est éteinte."
    Radio Seen Off has Telling "Elle est éteinte."
    Sponge Seen Wet has Telling "Elle est trempée, et goutte."
    Sponge Seen Dry has Telling "Elle est sèche."
    Spoon Seen Loaded has Telling "Elle déborde de purée."
    Spoon Seen Empty has Telling "Elle est vide."
    Jar Seen Low has Telling "Il n'en reste pas beaucoup."
    Jar Seen Empty has Telling "Il est vide, à part un peu de sucre au fond."
    Seen Inside Out has Telling "Il est à l'envers en ce moment : une boule lisse qui respire lentement. Il dort."
    Seen Starving has Telling "Il bave. Son ventre gargouille : il a très faim."
    Seen Hungry has Telling "Il a l'air d'avoir un peu faim."
    Seen Fed has Telling "Il a bien mangé."
    Seen Filthy has Telling "Il est crasseux, gris dans les plis."
    Seen Dirty has Telling "Il est un peu sale."
    Seen Clean has Telling "Il est propre."
    Seen Hairy has Telling "Ses cheveux poussent par touffes, là où ça leur chante."
    Seen Shaved has Telling "Il est rasé. Il ne reste que du poil ras, qui pique."
    Seen Shaved Here has Telling "Ils sont rasés par endroits."
    Seen Bald Here has Telling "À un endroit, plus rien ne pousse : la peau y est nue, un peu luisante."
    Seen Long Haired has Telling "Ils sont devenus longs."
    Seen Cropped has Telling "Ils sont coupés court."
    Seen Parted has Telling "Ses cheveux sont peignés sur le côté, sans un nœud."
    Seen In Spikes has Telling "Ses cheveux sont dressés en pics, sans un nœud."
    Seen Flat has Telling "Ses cheveux sont peignés à plat, sans un nœud."
    Seen Bald has Telling "Il ne lui reste plus un cheveu. Sa tête brille comme un œuf dur, et il en a l'air plutôt fier."
    Seen Tangled has Telling "Ses cheveux pendent, tout emmêlés."
    Seen Combed has Telling "Ses cheveux se dressent, sans un nœud."
    Seen Tired has Telling "Ses paupières sont lourdes."
    Seen Wet has Telling "Il est mouillé."

    Taking has Text "Prendre …", has Words "prends, ramasser, ramasse, attraper, attrape",
        has Telling "Tu prends ….",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Putting Down has Text "Poser … sur le bureau", has Words "poser, pose, mettre, mets, lâcher, lâche, laisser, laisse",
        has Telling "Tu poses … sur le bureau.",
        has Refusal "Tu ne tiens pas …."
    Soaking has Text "Tremper l'éponge dans la bassine", has Words "tremper, trempe, plonger, plonge, mouiller, mouille, mettre, mets",
        has Telling "L'éponge boit l'eau et ressort lourde, toute dégoulinante.",
        has Refusal "Il te faut l'éponge en main."
    Loading has Text "Plonger la cuillère dans le bol", has Words "plonger, plonge, tremper, trempe, remplir, remplis, mettre, mets",
        has Telling "La cuillère s'enfonce dans la purée et ressort bien pleine.",
        has Refusal "Il te faut la cuillère en main."
    Wrung Out has Telling "L'éponge est redevenue sèche."

    Washing has Text "Laver Gotchii", has Words "laver, lave, nettoyer, nettoie, frotter, frotte",
        has Telling "L'éponge mousse sur lui en faisant floc. Une eau grise coule.",
        has Refusal "Il te faut l'éponge en main, et mouillée."
    Washed In Part has Telling "Il est encore sale."
    Washed Clean has Telling "Il est propre, et tout dégoulinant."
    Drying has Text "Sécher Gotchii", has Words "sécher, sèche, essuyer, essuie",
        has Telling "Tu le frottes avec la serviette. Il se laisse aller contre elle.",
        has Refusal "Il te faut la serviette en main."
    Dried In Part has Telling "Il est encore humide."
    Dried Through has Telling "Il est sec."
    Feeding has Text "Nourrir Gotchii", has Words "nourrir, nourris, donner à manger, donne à manger",
        has Telling "Il vide la cuillère d'un coup, et mâche longtemps.",
        has Refusal "Il te faut la cuillère en main, et pleine."
    Giving A Candy has Text "Donner un bonbon à Gotchii", has Words "donner, donne, donner un bonbon, donne un bonbon",
        has Telling "Tu pêches un bonbon dans le pot. Il te le prend des doigts, et ça craque sous son unique dent.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Last Candy has Telling "C'était le dernier."
    Fed In Part has Telling "Il rouvre la bouche : il en veut encore."
    Fed Full has Telling "Il rote. Ça suffit comme ça."
    Brushing has Text "Brosser Gotchii", has Words "brosser, brosse, peigner, peigne, coiffer, coiffe",
        has Telling "Les poils de la brosse passent dans ses cheveux. Il ronronne.",
        has Refusal "Il te faut la brosse en main."
    Brushing Him Bald has Text "Brosser Gotchii", has Words "brosser, brosse, peigner, peigne, coiffer, coiffe",
        has Telling "Il n'y a rien à brosser. Les poils de la brosse couinent sur sa tête nue, et il ronronne quand même.",
        has Refusal "Il te faut la brosse en main."
    Brushed Damp has Telling "Ses cheveux sont humides, et ils se démêlent mieux."
    Brushed In Part has Telling "La brosse accroche encore dans les nœuds."
    Brushed Nearly has Telling "Les derniers nœuds cèdent."
    Brushed Smooth has Telling "Ses cheveux se dressent, sans un nœud."

    Stroking has Text "Caresser Gotchii", has Words "caresser, caresse, flatter, flatte",
        has Telling "Tu passes la main sur lui. Il est chaud, un peu collant, et il roucoule.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Poking has Text "Toucher Gotchii du doigt", has Words "toucher, touche, piquer, pique",
        has Telling "Ton doigt s'enfonce. Il couine.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Pressing has Text "Presser Gotchii", has Words "presser, presse, serrer, serre, écraser, écrase",
        has Telling "Tu l'aplatis. Il force, il couine, puis il reprend sa forme.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Turning In has Text "Retourner Gotchii à l'envers", has Words "retourner, retourne",
        has Telling "Il grince comme du caoutchouc, de plus en plus aigu, et pop : une boule lisse qui respire lentement."
    Turning Back has Text "Remettre Gotchii à l'endroit", has Words "retourner, retourne, remettre … à l'endroit, remets … à l'endroit",
        has Telling "Il grince, et pop, le revoilà : deux yeux, une dent, tout y est. Il cligne des yeux."
    Slept On has Telling "Gotchii a dormi tout ce temps-là. Il est reposé."
    Putting The Lamp Out has Text "Éteindre la lampe", has Words "éteindre, éteins, toucher, touche",
        has Telling "Clic. La lampe est éteinte.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Putting The Lamp On has Text "Allumer la lampe", has Words "allumer, allume, toucher, touche",
        has Telling "Clic. La lampe est allumée.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Turning The Radio Off has Text "Éteindre la radio", has Words "éteindre, éteins, toucher, touche",
        has Telling "Clic. La radio se tait.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
    Turning The Radio On has Text "Allumer la radio", has Words "allumer, allume, toucher, touche",
        has Telling "Clic. De la friture, un sifflement, puis de la musique.",
        has Refusal "Ta main est pleine. Pose d'abord ce que tu tiens."
}
Desk World In French speaks "fr".
