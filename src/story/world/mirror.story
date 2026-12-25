// The mirror, as text alone (docs/VIEWS.md part 10): what lies on the trunk for him to wear, and for his hair.
// What he wears is his wherever he goes: the code lays it with him at the next place (`is Clothing`).
Mirror World {
    // Where each thing is at home on the trunk.
    Hat belongs at Mirror Right.
    Sock belongs at Mirror Front Right.
    Comb belongs at Mirror Left.
    Scissors belongs at Mirror Front Left.
    Camera belongs at Mirror Back Left.
    Mirror Right is a Mark of the Mirror.
    Mirror Front Right is a Mark of the Mirror.
    Mirror Left is a Mark of the Mirror.
    Mirror Front Left is a Mark of the Mirror.
    Mirror Back Left is a Mark of the Mirror.

    // ─── The hat: on right, or pulled down over his eyes ───
    Hat is a Prop, is Clothing, is on the Mirror,
        has Text "the wool hat",
        has Words "hat, wool cap, toque, cap",
        has Description "A rust-coloured wool hat with a cream brim and a pompom. It is your size, which is his size.",
        has Refusal "It stays on him."
    Putting The Hat On is an Action, has Text "Put the wool hat on Gotchii", has Words "put, put on, dress, wear",
        has Telling "You set the hat on his head with both hands. He holds himself very straight in it.",
        has Refusal "You need the wool hat in your hand, his head bare, and him right side out."
        when { Toma puts the Hat on Gotchii. Toma holds the Hat. Gotchii is not Inside Out. Blanket is not on Gotchii. }
        then { Toma does not hold the Hat. Hat is on Gotchii. Hat is not Pulled Down. Toma releases the Hat. Hat lands. }
    Pulling The Hat Down is an Action, has Text "Pull the wool hat down over his eyes", has Words "pull, pull down, pull … down, cover",
        has Telling "You pull the hat down to his mouth. He holds quite still.",
        has Refusal "You need the wool hat in your hand, his head bare, and him right side out."
        when { Toma pulls the Hat on Gotchii. Toma holds the Hat. Gotchii is not Inside Out. Blanket is not on Gotchii. }
        then { Toma does not hold the Hat. Hat is on Gotchii. Hat is Pulled Down. Toma releases the Hat. Hat lands. }
    Hat Off
        when { Hat is Pulled Down. Hat is not on Gotchii. }
        then { Hat is not Pulled Down. }
    Hat Shaken Off has Telling "The hat flies off him."
        when { Gotchii flips. Hat is on Gotchii. }
        then { Hat is not on Gotchii. }
    Hat Seen On Him has Telling "Gotchii has it on."
        when { Toma looks at the Hat. Hat is on Gotchii. Hat is not Pulled Down. }
    Hat Seen Pulled Down has Telling "It is down over Gotchii's eyes."
        when { Toma looks at the Hat. Hat is on Gotchii. Hat is Pulled Down. }
    Hat Seen Cut has Telling "Two holes for his eyes are cut in it."
        when { Toma looks at the Hat. Hat is Cut. }
    Seen In The Hat has Telling "He wears the wool hat, and holds himself very straight."
        when { Toma looks at Gotchii. Hat is on Gotchii. Hat is not Pulled Down. }
    Seen Under The Hat has Telling "The wool hat is down over his eyes, and he sleeps in the dark of it."
        when { Toma looks at Gotchii. Hat is on Gotchii. Hat is Pulled Down. Hat is not Cut. }
    Seen Through The Hat has Telling "The wool hat is down to his mouth, and he looks out of its two holes."
        when { Toma looks at Gotchii. Hat is on Gotchii. Hat is Pulled Down. Hat is Cut. }
    // In the dark of it he sleeps, right side out. While no story is loaded, as everything that lasts.
    Dozing Under The Hat
        when { A Moment passes. Hat is on Gotchii. Hat is Pulled Down. Hat is not Cut. }
        then { Gotchii loses Fatigue 0.125. }

    // ─── The sock: a costume, or, inside out, a sleeping bag. Nothing reaches him through it ───
    Sock is a Prop, is Clothing, is on the Mirror,
        has Text "the big sock",
        has Words "sock, striped sock, wool sock",
        has Description "A long striped sock, large enough for all of him, with a hole in its toe.",
        has Refusal "It stays on him."
    Wrapped has Refusal "He is in the sock. Take it off him first."
    Putting The Sock On is an Action, has Text "Put the big sock on Gotchii", has Words "put, put on, dress, wear",
        has Telling "You pull the sock over him, all of him. Two eyes look out of the hole in its toe.",
        has Refusal "You need the big sock in your hand, and nothing else around him."
        when { Toma puts the Sock on Gotchii. Toma holds the Sock. Gotchii is not Inside Out. Blanket is not on Gotchii. }
        then { Toma does not hold the Sock. Sock is on Gotchii. Toma releases the Sock. Sock lands. }
    Putting Him To Bed In The Sock is an Action, has Text "Put Gotchii into the big sock", has Words "put, put on, put in, dress",
        has Telling "You roll the sock up around the smooth ball he is, like a sleeping bag. It goes up and down, slowly.",
        has Refusal "You need the big sock in your hand, and nothing else around him."
        when { Toma puts the Sock on Gotchii. Toma holds the Sock. Gotchii is Asleep. Blanket is not on Gotchii. }
        then { Toma does not hold the Sock. Sock is on Gotchii. Toma releases the Sock. Sock lands. }
    In The Sock
        when { Sock is on Gotchii. }
        then { Gotchii is Wrapped. }
    Out Of The Sock
        when { Gotchii is Wrapped. Sock is not on Gotchii. }
        then { Gotchii is not Wrapped. }
    Sock Shaken Off has Telling "He pops out of the sock."
        when { Gotchii flips. Sock is on Gotchii. }
        then { Sock is not on Gotchii. }
    Sock Seen On Him has Telling "Gotchii is in it."
        when { Toma looks at the Sock. Sock is on Gotchii. }
    Seen In The Sock has Telling "He is in the striped sock, all of him. His two eyes look out of the hole in its toe."
        when { Toma looks at Gotchii. Sock is on Gotchii. Gotchii is not Inside Out. }
    Seen Asleep In The Sock has Telling "He sleeps in the striped sock as in a sleeping bag."
        when { Toma looks at Gotchii. Sock is on Gotchii. Gotchii is Inside Out. }
    // In it he rests half as much again.
    Resting In The Sock
        when { A Moment passes. Sock is on Gotchii. Gotchii is Inside Out. }
        then { Gotchii loses Fatigue 0.125. }

    // ─── On his skin, and how warm it is: what the core keeps of him (src/game/ink.js, warmth.js), in words ───
    Seen Drawn On has Telling "There are marker lines on his skin."
        when { Toma looks at Gotchii. Gotchii is Drawn On. Gotchii is not Inside Out. Sock is not on Gotchii. }
    Seen Still Warm has Telling "He is still warm, and pink."
        when { Toma looks at Gotchii. Gotchii has Warmth at least 0.3. Gotchii is not Warm. }
    Gotchii has Warmth 0.

    // ─── What else lies on the trunk ───
    Comb is a Prop, is on the Mirror,
        has Text "the comb",
        has Words "pink comb",
        has Description "A pink comb with wide teeth, one of them shorter.",
        has Refusal "It stays where it is."
    Scissors is a Prop, is on the Mirror,
        has Text "the hair scissors",
        has Words "hair scissors, shears",
        has Description "Hair scissors with orange handles. They are for hair, and are kept away from everything else.",
        has Refusal "They stay where they are."
    Camera is a Prop, is on the Mirror,
        has Text "the instant camera",
        has Words "instant camera, photo camera",
        has Description "An instant camera. The photo comes out of its top, and has to be shaken.",
        has Refusal "It stays where it is."

    // The comb: one way at a time. What it does to his hair is done by the code (src/game/hair.js); so is what the scissors take off.
    Comb has Style "part".
    Combing is an Action, has Text "Comb Gotchii", has Words "comb",
        has Telling "The comb goes through, and his hair stays where you put it.",
        has Refusal "You need the comb in your hand, and his hair without knots: brush him first."
        when { Toma combs Gotchii. Toma holds the Comb. Gotchii has Tangle less than 0.35. Gotchii is not Inside Out. Gotchii is not Wrapped. Hat is not on Gotchii. }
        then { Gotchii loses Tangle 0.05. }
    Combing To The Sides is an Action, has Text "Comb his hair to both sides from now on", has Words "comb to sides, part",
        has Telling "To both sides, then, with a parting.",
        has Refusal "Take it in your hand first."
        when { Toma changes the Comb. Toma holds the Comb. Comb has Style "flat". }
        then { Comb has Style "part". }
    Combing In Spikes is an Action, has Text "Comb his hair in spikes from now on", has Words "comb in spikes, spike",
        has Telling "Straight up, then.",
        has Refusal "Take it in your hand first."
        when { Toma changes the Comb. Toma holds the Comb. Comb has Style "part". }
        then { Comb has Style "spike". }
    Combing Flat is an Action, has Text "Comb his hair flat from now on", has Words "comb flat, flatten",
        has Telling "Flat, then, all of it.",
        has Refusal "Take it in your hand first."
        when { Toma changes the Comb. Toma holds the Comb. Comb has Style "spike". }
        then { Comb has Style "flat". }

    Trimming is an Action, has Text "Cut Gotchii's hair shorter", has Words "cut, cut hair, trim, snip",
        has Telling "Snip, snip. It falls on him and around him, and he holds his breath.",
        has Refusal "You need the hair scissors in your hand, and his hair where they can get at it."
        when { Toma trims Gotchii. Toma holds the Scissors. Gotchii is not Inside Out. Gotchii is not Wrapped. Gotchii is not Bald. Gotchii is not Shaved. Hat is not on Gotchii. }
        then { Gotchii gains Dirt 0.06, loses Tangle 0.2. }
    Cutting The Hat is an Action, has Text "Cut two holes in the wool hat", has Words "cut, cut holes in, snip",
        has Telling "Two holes, for two eyes. One comes out larger than the other, which is right.",
        has Refusal "You need the hair scissors in your hand, and the hat down over his eyes, still whole."
        when { Toma cuts the Hat. Toma holds the Scissors. Hat is on Gotchii. Hat is Pulled Down. Hat is not Cut. }
        then { Hat is Cut. }
}

Mirror World In French {
    Hat has Text "la tuque de laine",
        has Words "tuque, bonnet, chapeau",
        has Description "Une tuque de laine couleur rouille, au rebord crème, avec un pompon. Elle est à ta taille, donc à la sienne.",
        has Refusal "Elle reste sur lui."
    Putting The Hat On has Text "Mettre la tuque de laine à Gotchii", has Words "mettre, mets, habiller, habille",
        has Telling "Tu poses la tuque sur sa tête, des deux mains. Il se tient tout droit dedans.",
        has Refusal "Il te faut la tuque de laine en main, sa tête nue, et lui à l'endroit."
    Pulling The Hat Down has Text "Baisser la tuque de laine sur ses yeux", has Words "baisser, baisse, tirer, tire, couvrir, couvre",
        has Telling "Tu descends la tuque jusqu'à sa bouche. Il ne bouge plus du tout.",
        has Refusal "Il te faut la tuque de laine en main, sa tête nue, et lui à l'endroit."
    Hat Shaken Off has Telling "La tuque s'envole."
    Hat Seen On Him has Telling "Gotchii la porte."
    Hat Seen Pulled Down has Telling "Elle est baissée sur les yeux de Gotchii."
    Hat Seen Cut has Telling "Deux trous y sont coupés pour ses yeux."
    Seen In The Hat has Telling "Il porte la tuque de laine, et se tient tout droit."
    Seen Under The Hat has Telling "La tuque de laine est baissée sur ses yeux, et il dort dans le noir."
    Seen Through The Hat has Telling "La tuque de laine lui descend jusqu'à la bouche, et il regarde par ses deux trous."

    Sock has Text "la grande chaussette",
        has Words "chaussette, bas, chaussette rayée",
        has Description "Une longue chaussette rayée, assez grande pour le contenir tout entier, avec un trou au bout.",
        has Refusal "Elle reste sur lui."
    Wrapped has Refusal "Il est dans la chaussette. Enlève-la-lui d'abord."
    Putting The Sock On has Text "Mettre la grande chaussette à Gotchii", has Words "mettre, mets, enfiler, enfile, habiller, habille",
        has Telling "Tu lui enfiles la chaussette, tout entier. Deux yeux regardent par le trou du bout.",
        has Refusal "Il te faut la grande chaussette en main, et rien d'autre autour de lui."
    Putting Him To Bed In The Sock has Text "Mettre Gotchii dans la grande chaussette", has Words "mettre, mets, enfiler, enfile",
        has Telling "Tu remontes la chaussette autour de la boule lisse, comme un sac de couchage. Elle monte et descend, lentement.",
        has Refusal "Il te faut la grande chaussette en main, et rien d'autre autour de lui."
    Sock Shaken Off has Telling "Il jaillit de la chaussette."
    Sock Seen On Him has Telling "Gotchii est dedans."
    Seen In The Sock has Telling "Il est tout entier dans la chaussette rayée. Ses deux yeux regardent par le trou du bout."
    Seen Asleep In The Sock has Telling "Il dort dans la chaussette rayée comme dans un sac de couchage."

    Seen Drawn On has Telling "Il y a des traits de marqueur sur sa peau."
    Seen Still Warm has Telling "Il est encore tout chaud, tout rose."

    Comb has Text "le peigne",
        has Words "peigne rose",
        has Description "Un peigne rose aux dents larges, dont une est plus courte.",
        has Refusal "Il reste où il est."
    Scissors has Text "les ciseaux à cheveux",
        has Words "ciseaux",
        has Description "Des ciseaux à cheveux aux poignées orange. Ils servent aux cheveux, et on les garde loin du reste.",
        has Refusal "Ils restent où ils sont."
    Camera has Text "l'appareil photo instantané",
        has Words "appareil photo, caméra",
        has Description "Un appareil photo instantané. La photo sort par le dessus, et il faut la secouer.",
        has Refusal "Il reste où il est."

    Combing has Text "Peigner Gotchii", has Words "peigner, peigne",
        has Telling "Le peigne passe, et ses cheveux restent où tu les mets.",
        has Refusal "Il te faut le peigne en main, et ses cheveux sans nœuds : brosse-le d'abord."
    Combing To The Sides has Text "Peigner désormais ses cheveux des deux côtés", has Words "peigner côtés, raie",
        has Telling "Des deux côtés, donc, avec une raie.",
        has Refusal "Prends-le d'abord en main."
    Combing In Spikes has Text "Peigner désormais ses cheveux en pics", has Words "peigner en pics, pics",
        has Telling "Tout droit vers le haut, donc.",
        has Refusal "Prends-le d'abord en main."
    Combing Flat has Text "Peigner désormais ses cheveux à plat", has Words "peigner à plat, aplatir",
        has Telling "À plat, donc, tous.",
        has Refusal "Prends-le d'abord en main."
    Trimming has Text "Couper les cheveux de Gotchii", has Words "couper, coupe, tailler, taille",
        has Telling "Clic, clic. Ça tombe sur lui et autour, et il retient son souffle.",
        has Refusal "Il te faut les ciseaux à cheveux en main, et ses cheveux à découvert."
    Cutting The Hat has Text "Découper deux trous dans la tuque de laine", has Words "couper, coupe, trouer, troue",
        has Telling "Deux trous, pour deux yeux. L'un est plus grand que l'autre, et c'est bien ainsi.",
        has Refusal "Il te faut les ciseaux à cheveux en main, et la tuque baissée sur ses yeux, encore entière."
}
Mirror World In French speaks "fr".
