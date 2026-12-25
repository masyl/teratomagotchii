// The notes from under the bedroom door (docs/VIEWS.md part 6), after what they say: which ones came, where they lie, and which were read. Somebody brings them only while the pixel 3D shows the rug. None is a Prop: it is read where it lies, and only the 3D takes it in a hand.
Notes World {
    Message One is a Letter,
        has Text "the first note",
        has Words "first note, note",
        has Refusal "There is no such note here."
    Message One Is Read Out has Telling "It says: Sleep well."
        when { Toma reads Message One. Message One is Read. }
    Message Two is a Letter,
        has Text "the second note",
        has Words "second note, note",
        has Refusal "There is no such note here."
    Message Two Is Read Out has Telling "It says: Soup at 6."
        when { Toma reads Message Two. Message Two is Read. }
    Message Three is a Letter,
        has Text "the third note",
        has Words "third note, note",
        has Refusal "There is no such note here."
    Message Three Is Read Out has Telling "It says: Too loud."
        when { Toma reads Message Three. Message Three is Read. }
    Message Four is a Letter,
        has Text "the fourth note",
        has Words "fourth note, note",
        has Refusal "There is no such note here."
    Message Four Is Read Out has Telling "It says: Is he ok?"
        when { Toma reads Message Four. Message Four is Read. }
    Message Five is a Letter,
        has Text "the fifth note",
        has Words "fifth note, note",
        has Refusal "There is no such note here."
    Message Five Is Read Out has Telling "It says: Kisses."
        when { Toma reads Message Five. Message Five is Read. }
    Message Six is a Letter,
        has Text "the sixth note",
        has Words "sixth note, note",
        has Refusal "There is no such note here."
    Message Six Is Read Out has Telling "It says: Thank you."
        when { Toma reads Message Six. Message Six is Read. }
    Message Seven is a Letter,
        has Text "the seventh note",
        has Words "seventh note, note",
        has Refusal "There is no such note here."
    Message Seven Is Read Out has Telling "It says: Knock knock."
        when { Toma reads Message Seven. Message Seven is Read. }
    Message Eight is a Letter,
        has Text "the eighth note",
        has Words "eighth note, note",
        has Refusal "There is no such note here."
    Message Eight Is Read Out has Telling "It says: Love you."
        when { Toma reads Message Eight. Message Eight is Read. }
    Reading At The Desk is an Action, has Text "Read …", has Words "read",
        has Telling "A small sheet, folded once, in large capitals.",
        has Refusal "There is no such note here."
        when { Toma reads Something. It is a Letter. It has Place "Desk". Toma is at the Desk. }
        then { It is Read. }
    Throwing Away At The Desk is an Action, has Text "Throw away …", has Words "throw away, tear, tear up, rip up",
        has Telling "Riiip. It is gone.",
        has Refusal "There is no such note here."
        when { Toma tears Something. It is a Letter. It is Read. It has Place "Desk". Toma is at the Desk. }
        then { It has Place "gone". }
    Reading At The Bed is an Action, has Text "Read …", has Words "read",
        has Telling "A small sheet, folded once, in large capitals.",
        has Refusal "There is no such note here."
        when { Toma reads Something. It is a Letter. It has Place "Bed". Toma is at the Bed. }
        then { It is Read. }
    Throwing Away At The Bed is an Action, has Text "Throw away …", has Words "throw away, tear, tear up, rip up",
        has Telling "Riiip. It is gone.",
        has Refusal "There is no such note here."
        when { Toma tears Something. It is a Letter. It is Read. It has Place "Bed". Toma is at the Bed. }
        then { It has Place "gone". }
    Reading At The Window is an Action, has Text "Read …", has Words "read",
        has Telling "A small sheet, folded once, in large capitals.",
        has Refusal "There is no such note here."
        when { Toma reads Something. It is a Letter. It has Place "Window". Toma is at the Window. }
        then { It is Read. }
    Throwing Away At The Window is an Action, has Text "Throw away …", has Words "throw away, tear, tear up, rip up",
        has Telling "Riiip. It is gone.",
        has Refusal "There is no such note here."
        when { Toma tears Something. It is a Letter. It is Read. It has Place "Window". Toma is at the Window. }
        then { It has Place "gone". }
    Reading At The Mirror is an Action, has Text "Read …", has Words "read",
        has Telling "A small sheet, folded once, in large capitals.",
        has Refusal "There is no such note here."
        when { Toma reads Something. It is a Letter. It has Place "Mirror". Toma is at the Mirror. }
        then { It is Read. }
    Throwing Away At The Mirror is an Action, has Text "Throw away …", has Words "throw away, tear, tear up, rip up",
        has Telling "Riiip. It is gone.",
        has Refusal "There is no such note here."
        when { Toma tears Something. It is a Letter. It is Read. It has Place "Mirror". Toma is at the Mirror. }
        then { It has Place "gone". }
    Reading At The Floor is an Action, has Text "Read …", has Words "read",
        has Telling "A small sheet, folded once, in large capitals.",
        has Refusal "There is no such note here."
        when { Toma reads Something. It is a Letter. It has Place "Floor". Toma is at the Floor. }
        then { It is Read. }
    Throwing Away At The Floor is an Action, has Text "Throw away …", has Words "throw away, tear, tear up, rip up",
        has Telling "Riiip. It is gone.",
        has Refusal "There is no such note here."
        when { Toma tears Something. It is a Letter. It is Read. It has Place "Floor". Toma is at the Floor. }
        then { It has Place "gone". }
}
Notes World In French speaks "fr".
Notes World In French {
    Message One has Text "le premier mot",
        has Words "premier mot, mot",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Message One Is Read Out has Telling "Ça dit : Dors bien."
    Message Two has Text "le deuxième mot",
        has Words "deuxième mot, mot",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Message Two Is Read Out has Telling "Ça dit : Soupe 6 h."
    Message Three has Text "le troisième mot",
        has Words "troisième mot, mot",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Message Three Is Read Out has Telling "Ça dit : Trop fort."
    Message Four has Text "le quatrième mot",
        has Words "quatrième mot, mot",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Message Four Is Read Out has Telling "Ça dit : Il va bien ?"
    Message Five has Text "le cinquième mot",
        has Words "cinquième mot, mot",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Message Five Is Read Out has Telling "Ça dit : Bisous."
    Message Six has Text "le sixième mot",
        has Words "sixième mot, mot",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Message Six Is Read Out has Telling "Ça dit : Merci."
    Message Seven has Text "le septième mot",
        has Words "septième mot, mot",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Message Seven Is Read Out has Telling "Ça dit : Toc toc."
    Message Eight has Text "le huitième mot",
        has Words "huitième mot, mot",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Message Eight Is Read Out has Telling "Ça dit : Je t'aime."
    Reading At The Desk has Text "Lire …", has Words "lire, lis",
        has Telling "Une petite feuille, pliée une fois, en grandes majuscules.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Throwing Away At The Desk has Text "Jeter …", has Words "jeter, jette, déchirer, déchire",
        has Telling "Criiic. Il n'est plus là.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Reading At The Bed has Text "Lire …", has Words "lire, lis",
        has Telling "Une petite feuille, pliée une fois, en grandes majuscules.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Throwing Away At The Bed has Text "Jeter …", has Words "jeter, jette, déchirer, déchire",
        has Telling "Criiic. Il n'est plus là.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Reading At The Window has Text "Lire …", has Words "lire, lis",
        has Telling "Une petite feuille, pliée une fois, en grandes majuscules.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Throwing Away At The Window has Text "Jeter …", has Words "jeter, jette, déchirer, déchire",
        has Telling "Criiic. Il n'est plus là.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Reading At The Mirror has Text "Lire …", has Words "lire, lis",
        has Telling "Une petite feuille, pliée une fois, en grandes majuscules.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Throwing Away At The Mirror has Text "Jeter …", has Words "jeter, jette, déchirer, déchire",
        has Telling "Criiic. Il n'est plus là.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Reading At The Floor has Text "Lire …", has Words "lire, lis",
        has Telling "Une petite feuille, pliée une fois, en grandes majuscules.",
        has Refusal "Il n'y a pas de mot comme ça ici."
    Throwing Away At The Floor has Text "Jeter …", has Words "jeter, jette, déchirer, déchire",
        has Telling "Criiic. Il n'est plus là.",
        has Refusal "Il n'y a pas de mot comme ça ici."
}
