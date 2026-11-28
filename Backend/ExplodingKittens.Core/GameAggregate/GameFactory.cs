using ExplodingKittens.Core.ActionAggregate.Contracts;
using ExplodingKittens.Core.CardAggregate;
using ExplodingKittens.Core.CardAggregate.Contracts;
using ExplodingKittens.Core.GameAggregate.Contracts;
using ExplodingKittens.Core.PlayerAggregate.Contracts;
using ExplodingKittens.Core.TableAggregate.Contracts;

namespace ExplodingKittens.Core.GameAggregate;

internal class GameFactory : IGameFactory
{
    private const int NumberOfCardsToDrawPerPlayer = 7;

    private readonly ICardDeckFactory _cardDeckFactory;
    private readonly IActionFactory _actionFactory;

    public GameFactory(ICardDeckFactory cardDeckFactory, IActionFactory actionFactory)
    {
        _cardDeckFactory = cardDeckFactory;
        _actionFactory = actionFactory;
    }

    public IGame CreateNewForTable(ITable table)
    {
        IPlayer[] players = table.SeatedPlayers.ToArray();
        if (players.Length < 2)
        {
            throw new InvalidOperationException("Not enough players to start a game.");
        }

        ICardDeck deck = _cardDeckFactory.CreateStandardDeckWithoutExplodingKittens(players.Length);
        deck.Shuffle();

        // Every player gets one defuse card + 7 other cards from the deck.
        // Defuse cards drawn while dealing are set aside and go back into the draw pile afterwards.
        var setAsideDefuseCards = new List<Card>();
        foreach (IPlayer player in players)
        {
            player.Hand.InsertCard(Card.Defuse);
            int dealt = 0;
            while (dealt < NumberOfCardsToDrawPerPlayer)
            {
                Card card = deck.DrawTopCard();
                if (card == Card.Defuse)
                {
                    setAsideDefuseCards.Add(card);
                    continue;
                }
                player.Hand.InsertCard(card);
                dealt++;
            }
        }
        foreach (Card defuse in setAsideDefuseCards)
        {
            deck.InsertCard(defuse);
        }

        // With 3 players or less, one third of the remaining cards is removed
        if (players.Length <= 3)
        {
            int numberOfCardsToRemove = deck.CardCount / 3;
            for (int i = 0; i < numberOfCardsToRemove; i++)
            {
                deck.DrawTopCard();
            }
        }

        for (int i = 0; i < players.Length - 1; i++)
        {
            deck.InsertCard(Card.ExplodingKitten);
        }
        deck.Shuffle();

        // The youngest player starts
        Guid startingPlayerId = players.OrderByDescending(p => p.BirthDate).First().Id;

        return new Game(Guid.NewGuid(), players, deck, startingPlayerId, _actionFactory);
    }
}
