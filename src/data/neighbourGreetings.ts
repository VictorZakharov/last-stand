// The greeting belongs to the person at this particular post. Do not
// assume the player came from a particular direction or saw a delivery.
type Welcome = [first: string, occupied: string, remembered: string, back: string];

// sorted
export const greetings: Record<string, Welcome> = {
  archer: [
    'Come up for the view? You can see the road between those trees.',
    'Speak up a little. The wind takes half of what you say.',
    'Back for another look over the wall?',
    'I was beginning to think I’d scared you off.'],
  'castle:guard:bridge': [
    'Mind the edge there. It’s quite a drop to the river.',
    'I’ve an eye on the bridge. Go on, I can hear you.',
    'There you are again. How’s the road?',
    'Stay on this side of me. I’ll hear you better.'],
  'castle:guard:receiving': [
    'If you’re looking for the clerk, try the scales.',
    'Leave a bit of room for the team, would you?',
    'Come to see what we’ve got in?',
    'Aye, what else did you need?'],
  'castle:recruit:0': [
    'Kit. Blue plume. The one who keeps getting hit on the same elbow.',
    'Give me a moment to get my breath back.',
    'See that last one? I got my elbow out of the way.',
    'Quick, before Rafe gets his wind back.'],
  'castle:recruit:1': [
    'I’m Rafe. Has Kit told you why I’m wearing the red plume? Lost a wager.',
    'Best stay off the sand till we’ve finished this round.',
    'Back to see if I’ve won my old plume back?',
    'One more thing? Go on.'],
  'castle:rowan:athol': [
    'Athol, from Ironbridge. Mind the corners of that chest.',
    'Give the lads room to turn, will you?',
    'There’s a face I know. How’s your gear holding up?',
    'What did I miss?'],
  'castle:rowan:berel': [
    'Berel. We’ve come down from Green Hill. Hear my knees creak?',
    'A minute, friend. I’m listening for the bell.',
    'We know you, don’t we, lass?',
    'Forgot something on the hill?'],
  'castle:rowan:cedric': [
    'Cedric, West Mill. If I’ve got flour on my nose, tell me now.',
    'One moment. I’m counting sacks.',
    'Ah, my favourite excuse to stop counting.',
    'You’ve come back for the recipe, have you?'],
  'castle:rowan:rowan': [
    'Rowan, from North Farm. Come and stand where she can see you.',
    'I’ve an eye on the cart. Go ahead.',
    'Good to see you again. She knows your step too.',
    'Aye, I’ve a moment yet.'],
  'castleKeep:guard:armoury': [
    'Looking for a blade, or someone to mend one?',
    'Give me a moment. I’d rather keep all my fingers.',
    'Did you ever find what you were after?',
    'Go on. I’ve time yet.'],
  'castleKeep:guard:hall': [
    'Looking for someone in the hall?',
    'Stand clear of the doors for me. They swing wide.',
    'I recognise that tread. Where are you bound today?',
    'Did you forget something in there?'],
  elder: [
    'Come a little closer. I’ll let the stone stop so I can hear you.',
    'Just a moment while I check this edge.',
    'I thought I knew those footsteps. Come on up.',
    'I was hoping you’d stay a little longer.'],
  guard: [
    'Everything all right on your way here?',
    'I’ll listen. Keep the way clear for me.',
    'I know you. Anything to report?',
    'Another thing before you go?'],
  inspector: [
    'Are you here about a load?',
    'Hold on to that thought. I lose my place at the least sound.',
    'Back again? Tell me the trouble.',
    'I’ve still got the book open.'],
  page: [
    'Have you a message for someone?',
    'I can spare a moment. Only a moment, mind.',
    'I remember you. What can I do?',
    'Wait, was there more?'],
  porter: [
    'Heavy going, this job. Have you ever tried it?',
    'Mind your toes. What is it?',
    'I’d know that face anywhere. How are you?',
    'You caught me before I got away.'],
  recruit: [
    'You’ve been out on the road, haven’t you?',
    'They’ll have me doing this till supper. What’s up?',
    'Got time for another word?',
    'Oh, I thought you’d gone.'],
  traveller: [
    'That bandage is holding. Thank you for stopping. What can I do for you?',
    'Forgive me if I don’t stand. This chest is keeping me upright.',
    'You’ve stopped for me before. I won’t forget it.',
    'I’m still here. What did you want to know?'],
  'village:alys': [
    'You can tell me if I’ve left one side a bit high.',
    'Careful of the cuttings. They catch in your boots.',
    'You’ve come back! Have a look at the new growth.',
    'Go on, I’m listening.'],
  'village:east': [
    'Giles. Pleased to meet you. Have you found your way round?',
    'Speak a little louder for me, would you?',
    'Ah, we’ve met. Here in the square, wasn’t it?',
    'We missed a bit, did we?'],
  'village:edwin': [
    'First time up these steps? They’re older than the Hall.',
    'Take care where you put your feet there.',
    'You’ve found your way back to the Hall, then.',
    'Was there something else about the Hall?'],
  'village:west': [
    'I’m Piers. If you need directions, you might be better off asking Giles.',
    'Walk with me a moment, will you?',
    'It’s you! I’m getting quite good at spotting you in the square.',
    'That was quick. What did I miss?'],
};

// The player has thanked this particular person before. Alternate a
// detail of their shared place with a more personal greeting next time.
// sorted
const familiar: Record<string, [string, string]> = {
  archer: [
    'Hear that little whistle? Wind along the wall. I hardly notice it now.',
    'I’d know that step on the wall anywhere. Come on up.'],
  'castle:guard:bridge': [
    'Funny how I can hear your boots on the bridge before I see you.',
    'I’ve been meaning to ask. How’s the road treating you?'],
  'castle:guard:receiving': [
    'You’ve a better view of the scales than I’ve got, I’ll wager.',
    'If you want a quiet word, now’s your chance.'],
  'castle:recruit:0': [
    'Did you see my guard that time? I remembered the elbow.',
    'You can tell me honestly. Am I getting any quicker?'],
  'castle:recruit:1': [
    'Kit says you bring me luck. Don’t go far.',
    'I was hoping you’d come by. I need a second opinion.'],
  'castle:rowan:athol': [
    'I always think of you when we come over that bridge.',
    'Well met. Still putting that gear to good use?'],
  'castle:rowan:berel': [
    'You’re a welcome sight after that long climb out of Green Hill.',
    'Did you hear my knees coming this time?'],
  'castle:rowan:cedric': [
    'You’ve come just in time to save me from counting those sacks twice.',
    'Tell me I’ve got all the flour off my face this time.'],
  'castle:rowan:rowan': [
    'See her ears turn? She knows you.',
    'Ah, there you are. How’ve you been since I saw you last?'],
  'castleKeep:guard:armoury': [
    'It’s good to talk to someone who knows which end to hold.',
    'I’d offer you a seat, but I need the bench.'],
  'castleKeep:guard:hall': [
    'I can hear you coming even over the squeak of these hinges.',
    'I can spare a word while it’s quiet. How do you fare?'],
  elder: [
    'Well, listen to that. I can pick out your footsteps even over the grindstone.',
    'Come a little closer. I like hearing how you’re getting on.'],
  guard: [
    'I’m glad it’s you. What news?',
    'Have you got a moment? It’s been a long watch.'],
  inspector: [
    'A friendly face at my desk. Are you here on business?',
    'Another minute with these figures and I’d have lost the use of my eyes.'],
  page: [
    'Tell me quickly. I’d rather hear it from you.',
    'I saw you and thought, there’s someone worth stopping for.'],
  porter: [
    'I can spare you a word before the next load.',
    'Good to see you. How are your feet after all that walking?'],
  traveller: [
    'The ache’s easing off. I’m glad you stayed to help.',
    'I’m glad you came back. It gets very quiet out here.'],
  'village:alys': [
    'Tell me true. Does that side still look a little high?',
    'You always stop for a word. I like that.'],
  'village:east': [
    'I wonder which of us spotted you first, me or Piers.',
    'You know, I look for you now when I cross the square.'],
  'village:edwin': [
    'I could tell it was you halfway up the steps.',
    'I’ve a minute if you want to talk. It’s good to see you.'],
  'village:west': [
    'I’ve finally learned the way to the library. Don’t ask me to draw you a map.',
    'Look who’s here. I owe you a good story, don’t I?'],
};

export function familiarGreeting(id: string, role: string | undefined, visits: number, remembered?: string) {
  const pair = familiar[id] ?? (role ? familiar[role] : undefined);
  const n = (visits - 1) % 5;
  if (n === 0) return 'There’s a friendly face. How are you keeping?';
  if (n === 1) return pair?.[0] ?? 'How’ve you been since we last spoke?';
  if (n === 2) return remembered ?? 'I was hoping I’d see you again.';
  if (n === 3) return pair?.[1] ?? 'Ah, it’s you. Have you a moment?';
  return 'Come and talk to me a while. What’s on your mind?';
}
