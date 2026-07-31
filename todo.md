# TODO LIST

- [ ] update core loader to include regions
- [ ] update core loader to pull more data for cards with game logic
- [ ] review methods exposed on each class
- [ ] The Iron Enchiridion
- [ ] Chronicles of X [ Story Name / Player Name ]

/*
storyteller class (aka story manager)

saveFile = {
    name
    teaser
    move_ids[]
    asset_ids[]
    oracle_ids[]
    truth_ids[]
    active_truth_ids[]
    region_ids[]
    character_ids[]
    creature_ids[]
    place_ids[]
    vow_ids[]
    narration_ids[]
    event_ids[]
}

activeStory = {
    name
    teaser
    moves{} // hydrate from full db
    assets{} // hydrate from full db
    oracles{} // hydrate from full db
    truths{} // must include properties indicating which were in active_truth_ids
    regions{} // hydrate from full db
    characters{}  // hydrate from full db
    creatures{} // hydrate from full db
    places{} // hydrate from full db
    vows{} // hydrate from full db
    narrations{} // hydrate from full db
    events{} // hydrate from full db
}

#new_story = creates new story from template (not yet saved)
#open_story = load active_story data with all object details from save_file
#save_story = save current story file
#finish_story = sets story to read-only mode

#edit_universe = ?maybe via a UniverseManager that specializes in adding/removing from the story, and cloning/editing
#update_active_truths = track which options are active

#names = quick access via active_story, otherwise null
#teaser = quick access via active_story, otherwise null
#moves = quick access via active_story, otherwise null
#assets = quick access via active_story, otherwise null
#oracles = quick access via active_story, otherwise null
#truths = quick access via active_story, otherwise null
#regions = quick access via active_story, otherwise null
#active_truths = quick access via active_story, otherwise null
#characters = prob CharacterManager
    #list
    #view(character_id)
    #add_asset(character_id,asset_id)
    #remove_asset(character_id,asset_id)
    #update_asset(character_id,asset_id,data)
    # existing methods from character_manager.js
#creatures = quick access via active_story, otherwise null
#places = quick access via active_story, otherwise null
#vows = quick access via active_story, otherwise null
#narrations = quick access via active_story, otherwise null // new object type with id, created_at, type, text
#events = quick access via active_story, otherwise null

#preview_move(move_id,player_id=null) = move card details, if player included show preview of any math with their stats
#make_move(move_id,player_id) = creates a new event logging the move and any resulting updates to character stats
#new_narration
#edit_narration
#delete_narration
#log_event(data)


``````````
Dice and Outcome Manager class
#rollADie(max) returns a random int between 1-max
#rollAction returns rollADie(6)
#rollChallenge returns { 1: rollADie(10), 2: rollADie(10) }

#checkOutcome(check,challenge) strong / weak / miss

*/

/* CSS HEX */
--black: #000000ff;
--alabaster-grey: #e1e1e1ff;
--white: #ffffffff;
--faded-copper: #99815cff;
--oxidized-iron: #a3270fff;
--black-cherry: #641818ff;

/* CSS HSL */
--black: hsla(0, 0%, 0%, 1);
--alabaster-grey: hsla(0, 0%, 88%, 1);
--white: hsla(0, 0%, 100%, 1);
--faded-copper: hsla(36, 25%, 48%, 1);
--oxidized-iron: hsla(10, 83%, 35%, 1);
--black-cherry: hsla(0, 61%, 24%, 1);

/* CSS HEX */
--black: #000000ff;
--white: #ffffffff;
--golden-bronze: #c99c47ff;
--oxidized-iron: #a43019ff;
--black-cherry: #5d0a0aff;

/* CSS HSL */
--black: hsla(0, 0%, 0%, 1);
--white: hsla(0, 0%, 100%, 1);
--golden-bronze: hsla(39, 55%, 53%, 1);
--oxidized-iron: hsla(10, 74%, 37%, 1);
--black-cherry: hsla(0, 81%, 20%, 1);

/* SCSS HEX */
$black: #000000ff;
$white: #ffffffff;
$golden-bronze: #c99c47ff;
$oxidized-iron: #a43019ff;
$black-cherry: #5d0a0aff;

/* SCSS HSL */
$black: hsla(0, 0%, 0%, 1);
$white: hsla(0, 0%, 100%, 1);
$golden-bronze: hsla(39, 55%, 53%, 1);
$oxidized-iron: hsla(10, 74%, 37%, 1);
$black-cherry: hsla(0, 81%, 20%, 1);

/* SCSS RGB */
$black: rgba(0, 0, 0, 1);
$white: rgba(255, 255, 255, 1);
$golden-bronze: rgba(201, 156, 71, 1);
$oxidized-iron: rgba(164, 48, 25, 1);
$black-cherry: rgba(93, 10, 10, 1);

/* SCSS Gradient */
$gradient-top: linear-gradient(0deg, #000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);
$gradient-right: linear-gradient(90deg, #000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);
$gradient-bottom: linear-gradient(180deg, #000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);
$gradient-left: linear-gradient(270deg, #000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);
$gradient-top-right: linear-gradient(45deg, #000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);
$gradient-bottom-right: linear-gradient(135deg, #000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);
$gradient-top-left: linear-gradient(225deg, #000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);
$gradient-bottom-left: linear-gradient(315deg, #000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);
$gradient-radial: radial-gradient(#000000ff, #ffffffff, #c99c47ff, #a43019ff, #5d0a0aff);