# TODO LIST

- [ ] update core loader to include regions
- [ ] update core loader to pull more data for cards with game logic
- [ ] review methods exposed on each class
- [ ] 

/*
storyteller class (aka story manager)

save_file = {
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

active_story = {
    name
    teaser
    universe { # maybe not a helpful wrapper unless using UniverseManager?
        moves{}
        assets{}
        oracles{}
        truths{}
        regions{}
    }
    active_truths{}
    characters{} = CharacterManager
    creatures{}
    places{}
    vows{}
    narrations{}
    events{}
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
--oxidized-iron: #a3270fff;
--black-cherry: #641818ff;

/* CSS HSL */
--black: hsla(0, 0%, 0%, 1);
--alabaster-grey: hsla(0, 0%, 88%, 1);
--white: hsla(0, 0%, 100%, 1);
--oxidized-iron: hsla(10, 83%, 35%, 1);
--black-cherry: hsla(0, 61%, 24%, 1);

/* SCSS HEX */
$black: #000000ff;
$alabaster-grey: #e1e1e1ff;
$white: #ffffffff;
$oxidized-iron: #a3270fff;
$black-cherry: #641818ff;

/* SCSS HSL */
$black: hsla(0, 0%, 0%, 1);
$alabaster-grey: hsla(0, 0%, 88%, 1);
$white: hsla(0, 0%, 100%, 1);
$oxidized-iron: hsla(10, 83%, 35%, 1);
$black-cherry: hsla(0, 61%, 24%, 1);

/* SCSS RGB */
$black: rgba(0, 0, 0, 1);
$alabaster-grey: rgba(225, 225, 225, 1);
$white: rgba(255, 255, 255, 1);
$oxidized-iron: rgba(163, 39, 15, 1);
$black-cherry: rgba(100, 24, 24, 1);

/* SCSS Gradient */
$gradient-top: linear-gradient(0deg, #000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);
$gradient-right: linear-gradient(90deg, #000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);
$gradient-bottom: linear-gradient(180deg, #000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);
$gradient-left: linear-gradient(270deg, #000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);
$gradient-top-right: linear-gradient(45deg, #000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);
$gradient-bottom-right: linear-gradient(135deg, #000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);
$gradient-top-left: linear-gradient(225deg, #000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);
$gradient-bottom-left: linear-gradient(315deg, #000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);
$gradient-radial: radial-gradient(#000000ff, #e1e1e1ff, #ffffffff, #a3270fff, #641818ff);